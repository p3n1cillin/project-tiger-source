# SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
# SPDX-License-Identifier: GPL-2.0-or-later
<#
.SYNOPSIS
Adds extra Guardians to a running This PC session, so one PC can form a fireteam (Trials needs three).

.DESCRIPTION
Start Destiny with Play on This PC first, then run this while the game is open. Each extra game is a
second copy of the emulator with its own user folder (under the Project Tiger folder in %LOCALAPPDATA%, local-guardians),
shadNet name and peer address, connected to the session's own servers. A new name starts as a copy of
your Guardian (D1_STORE_IMPORT) and keeps its own save from then on.

Leave this window open. It closes the extra games when your own game closes, or on Ctrl+C. Only the
processes it started are stopped.

    .\bin\pwsh\pwsh.exe -File tools\launcher\Add-LocalGuardians.ps1
#>
[CmdletBinding()]
param(
    [string[]]$Names = @('Tiger2', 'Tiger3'),
    [string]$Resolution = '1280x720',
    # Extra games already running from an earlier call of this script, so a second call gets its own addresses.
    [ValidateRange(0, 4)][int]$Skip = 0,
    # Check everything and print what would start; nothing is started or written.
    [switch]$DryRun
)
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
. (Join-Path $repo 'tools\ps4_setup\D1Paths.ps1')

function Read-EnvFile([string]$Path) {
    $values = [ordered]@{}
    foreach ($line in Get-Content -LiteralPath $Path) {
        if ($line -match '^([A-Za-z_][A-Za-z0-9_]*)=(.*)$') { $values[$Matches[1]] = $Matches[2] }
    }
    $values
}

$Names = @($Names -split ',')  # pwsh -File passes a comma list as one string
if (@($Names -notmatch '^[A-Za-z0-9_-]{3,16}$').Count) { throw 'Names are 3-16 letters, digits, _ or -.' }
if ($Skip + $Names.Count -gt 5) { throw 'At most five extra Guardians (a full match here is six players).' }
$main = @(Get-CimInstance Win32_Process -Filter "Name='shadPS4.exe'" | Where-Object { $_.ExecutablePath -like (Join-Path $repo '*') })
if ($main.Count -ne 1) { throw "Start Destiny on This PC first (found $($main.Count) running games, need exactly one)." }
$emuExe = $main[0].ExecutablePath
# The launcher's "Run without the emulator" runtime (bin\native): it takes its name from D1_USER_NAME, keeps its files in
# %LOCALAPPDATA%\d1native and writes its log beside the program, so each extra game gets its own copy of both.
$native = Test-D1ContainedCapable $emuExe 'D1_USER_NAME'
$arguments = $main[0].CommandLine -replace '^\s*("[^"]*"|\S+)\s*', ''

$runs = Join-Path (Get-D1Path Staging) 'full-game'
$run = Get-ChildItem -LiteralPath $runs -Directory |
    Where-Object { Test-Path -LiteralPath (Join-Path $_.FullName 'boot\servers.ready') } |
    Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $run) { throw "No session run folder under $runs." }
$server = Read-EnvFile (Join-Path $run.FullName 'server.env')
$emulator = Read-EnvFile (Join-Path $run.FullName 'emulator.env')
if ($server['D1_MP'] -ne '1' -or $emulator['D1_NET_SELF'] -ne '10.78.0.1' -or -not $server['D1_STORE_IMPORT']) {
    throw 'This game was started without the local multiplayer settings. Close it and press Play again.'
}
$store = if ($server['D1_STORE_DIR']) { $server['D1_STORE_DIR'] } else { Join-Path (Get-D1UserFolder $env:LOCALAPPDATA) 'player-store' }
$mainUser = Join-Path (Split-Path $emuExe) 'user'
$base = Join-Path (Get-D1UserFolder $env:LOCALAPPDATA) 'local-guardians'

$extras = for ($i = 0; $i -lt $Names.Count; $i++) {
    $n = $Skip + $i
    [pscustomobject]@{ Name = $Names[$i]; User = Join-Path $base "$($Names[$i])\user"; Host = "127.77.$($n + 1).2"; Self = "10.78.0.$($n + 2)"; Port = 3659 + $n }
}
"Session: $($run.Name)"
$extras | ForEach-Object { "  $($_.Name): $($_.Self), folder $($_.User)" }
if ($DryRun) { return }

New-Item -ItemType Directory -Force (Split-Path $server['D1_STORE_IMPORT']) | Out-Null
$import = $server['D1_STORE_IMPORT']
$kept = @(if (Test-Path -LiteralPath $import) { Get-Content -LiteralPath $import | Where-Object { ($_ -split "`t")[0] -notin $Names } })
$kept + @($extras | ForEach-Object { "$($_.Name)`t$store" }) | Set-Content -LiteralPath $import

foreach ($x in $extras) {
    $folder = Split-Path $x.User
    New-Item -ItemType Directory -Force (Join-Path $x.User 'log') | Out-Null
    if ($native) {
        $app = Join-Path $folder 'app'
        New-Item -ItemType Directory -Force $app | Out-Null
        Get-ChildItem -LiteralPath (Split-Path $emuExe) -Exclude 'user' | Copy-Item -Destination $app -Recurse -Force
        $data = Join-Path $folder 'localappdata\d1native'
        if (-not (Test-Path -LiteralPath $data)) {
            New-Item -ItemType Directory -Force (Split-Path $data) | Out-Null
            $source = Join-Path $env:LOCALAPPDATA 'd1native'
            if (Test-Path -LiteralPath $source) { Copy-Item -LiteralPath $source -Destination $data -Recurse -ErrorAction SilentlyContinue }
        }
        continue
    }
    foreach ($sub in 'sys_modules', 'fonts', 'custom_modules', 'custom_configs', 'input_config', 'home') {
        $source = Join-Path $mainUser $sub
        $target = Join-Path $x.User $sub
        if ((Test-Path -LiteralPath $source) -and -not (Test-Path -LiteralPath $target)) { Copy-Item -LiteralPath $source -Destination $target -Recurse }
    }
    $keys = Join-Path $mainUser 'keys.json'
    if (Test-Path -LiteralPath $keys) { Copy-Item -LiteralPath $keys -Destination $x.User -Force }
    $config = Get-Content -LiteralPath (Join-Path $mainUser 'config.json') -Raw | ConvertFrom-Json
    if ($config.Network) { $config.Network | Add-Member -NotePropertyName p2p_port -NotePropertyValue $x.Port -Force }
    $config | ConvertTo-Json -Depth 20 | Set-Content -LiteralPath (Join-Path $x.User 'config.json')
    $users = Get-Content -LiteralPath (Join-Path $mainUser 'users.json') -Raw | ConvertFrom-Json
    $user = $users.Users.user | Where-Object { $_.user_id -eq 1000 }
    if (-not $user) { throw 'users.json has no user 1000.' }
    $user.shadnet_npid = $x.Name
    $users | ConvertTo-Json -Depth 20 | Set-Content -LiteralPath (Join-Path $x.User 'users.json')
}

$started = @()
try {
    $forwardLog = Join-Path $base "forward-$Skip.log"
    $python = Join-Path $repo 'bin\python\python.exe'
    if (-not (Test-Path -LiteralPath $python)) { $python = 'python' }
    $forward = Start-Process $python -NoNewWindow -PassThru -RedirectStandardOutput $forwardLog -RedirectStandardError "$forwardLog.err" `
        -ArgumentList (@("`"$(Join-Path $repo 'tools\ps4_setup\d1-two-clients-forward.py')`"", '127.77.0.2') + $extras.Host)
    $started += $forward
    $deadline = (Get-Date).AddSeconds(20)
    while (-not (Select-String -LiteralPath $forwardLog -Pattern '^ready' -Quiet -ErrorAction SilentlyContinue)) {
        if ($forward.HasExited -or (Get-Date) -gt $deadline) { throw "The forwarder did not start: $(Get-Content "$forwardLog.err" -Tail 1)" }
        Start-Sleep -Milliseconds 300
    }
    $hosts = Get-D1AsciiPath (Join-Path $repo 'tools\ps4_setup\d1-hosts.txt')
    $games = foreach ($x in $extras) {
        $folder = Split-Path $x.User
        $program = if ($native) { Join-Path $folder 'app\shadPS4.exe' } else { $emuExe }
        $psi = [Diagnostics.ProcessStartInfo]::new($program, $arguments)
        $psi.UseShellExecute = $false
        # The emulator takes .\user from its working folder.
        $psi.WorkingDirectory = if ($native) { Split-Path $program } else { $folder }
        $settings = [ordered]@{} + $emulator
        if ($native) {
            $settings['D1_USER_NAME'] = $x.Name
            $settings['D1_PLAYER_NAME'] = $x.Name
            $settings['LOCALAPPDATA'] = Join-Path $folder 'localappdata'
        }
        $settings['D1_GUEST_IP'] = '10.77.0.2'
        $settings['D1_NET_HOSTS'] = $hosts
        $settings['D1_NET_CONTAINED'] = $x.Host
        $settings['D1_NET_SELF'] = $x.Self
        $settings['D1_FULLSCREEN'] = 'off'
        $settings['D1_RESOLUTION'] = $Resolution
        $settings['D1_DISCORD_STATUS_FILE'] = ''
        foreach ($key in $settings.Keys) {
            if ($settings[$key] -eq '') { $psi.Environment.Remove($key) | Out-Null } else { $psi.Environment[$key] = $settings[$key] }
        }
        $game = [Diagnostics.Process]::Start($psi)
        $started += $game
        Write-Host "$($x.Name) started (pid $($game.Id))."
        Start-Sleep -Seconds 20
        $game
    }
    Write-Host 'Leave this window open. Ctrl+C closes the extra games.'
    Add-Type -Namespace D1 -Name Window -MemberDefinition '[DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern bool SetWindowText(IntPtr window, string title);'
    while ((Get-Process -Id $main[0].ProcessId -ErrorAction SilentlyContinue) -and @($games | Where-Object { -not $_.HasExited }).Count) {
        for ($i = 0; $i -lt $Names.Count; $i++) {
            $game = @($games)[$i]
            $game.Refresh()
            if (-not $game.HasExited -and $game.MainWindowHandle -ne [IntPtr]::Zero -and $game.MainWindowTitle -ne "Destiny - $($Names[$i])") {
                [D1.Window]::SetWindowText($game.MainWindowHandle, "Destiny - $($Names[$i])") | Out-Null
            }
        }
        Start-Sleep -Seconds 2
    }
} finally {
    foreach ($process in $started) {
        if (-not $process.HasExited) { Stop-Process -Id $process.Id -ErrorAction SilentlyContinue }
    }
}
