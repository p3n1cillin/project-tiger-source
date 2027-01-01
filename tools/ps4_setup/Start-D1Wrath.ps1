# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
# Run in a fresh pwsh process. Uses the tester release's contained local servers.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][int]$Activity,
    [string]$Bundles = $env:D1_BUNDLES_DIR,
    [string]$Tiger = $env:D1_TIGER_DIR,
    [ValidateRange(0,1440)][int]$Minutes = 0,
    [switch]$AutoStart, [switch]$PrepareOnly, [switch]$BotSession
)
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/D1Paths.ps1"
$repo = (Resolve-Path "$PSScriptRoot/../..").Path
$node = (Resolve-Path "$repo/bin/node/node.exe").Path
if (!$Tiger) { $Tiger = $env:D1_TIGER }
if (!$Tiger) { $Tiger = "$repo/third-party/Blam-Network_tiger" }
$env:D1_TIGER = (Resolve-Path -LiteralPath $Tiger).Path
if (!$Bundles) {
    # The same export cache that Orbit uses, tied to the player's copy.
    $result = & $node "$repo/tools/script-host/tools/launch.mjs" --prepare --game (Get-D1Path Game)
    if ($LASTEXITCODE -or !$result) { throw 'The mission bundle export failed.' }
    $prepared = ($result | Select-Object -Last 1) | ConvertFrom-Json
    if ($prepared.error) { throw $prepared.error }
    $Bundles = $prepared.bundles
}
$name = "wrath-$Activity-$([guid]::NewGuid().ToString('N').Substring(0,10))"
$run = Get-D1Path Staging $name
$python = Join-Path $repo 'bin/python/python.exe'
if (!(Test-Path -LiteralPath $python)) { $python = (Get-Command python).Source }
$extra = @()
if ($BotSession) { $extra += '--bot-session' }
& $python "$PSScriptRoot/d1-wrath-env.py" $Activity --run $run --bundles $Bundles --node $node --tiger $Tiger @extra
if ($LASTEXITCODE) { throw 'The local raid profile could not be built.' }
$settings = Join-Path $run 'raid.env'
if ($PrepareOnly) { return $settings }
# Keep the normal player store, emulator saves and preferences out of this session.
$homeDir = Join-Path $run 'emulator'
New-Item -ItemType Directory -Path "$homeDir/user" | Out-Null
Copy-Item -LiteralPath (Get-D1Path ShadPS4 'shadPS4.exe') -Destination $homeDir
$modules = Get-D1Path ShadPS4 'user/sys_modules'
if (Test-Path -LiteralPath $modules) { Copy-Item -LiteralPath $modules -Destination "$homeDir/user" -Recurse }
$env:D1_GAME = Get-D1Path Game
$env:D1_MANIFEST = Get-D1Path Manifest
$env:D1_EBOOT = Get-D1Path Elf
$env:D1_STAGING = $run
$env:D1_SHADPS4 = $homeDir
$env:D1_HITCH_HALT = '0'
$env:D1_EXCEPTION_HANDLERS = '1'
$env:D1_DRAW_FAST = '1'
$env:D1_AUDIO_SYNC = '1'
$env:D1_CLEAN_EXIT = '1'
$env:D1_PAD_KEEP_KEYBOARD = '1'
& "$PSScriptRoot/Start-D1ContainedBoot.ps1" -Name $name -LabIp 10.77.0.2 -LocalContained -Minutes $Minutes `
    -ActivityHost -Activity pvp_moonbase -ClientPatch "$repo/ps4/patches/CUSA00219-56578-lab-orbit.xml" `
    -ServerBin "$repo/bin/servers" -ServerEnvFile $settings -OperatorInput:(!$AutoStart) -TitleDelaySeconds 22 -CharacterGraceSeconds 4
