# SPDX-License-Identifier: GPL-2.0-or-later
#requires -Version 7.3
<#
.SYNOPSIS
  Copies the trimmed tiger runtime (MIT) from a built tiger checkout into a folder, laid out like the checkout.
.DESCRIPTION
  The mission-script sidecar needs BullShcript, and the content export needs gibbon, poodle and cstruct. Upstream
  (Blam Network's tiger) is private now, so the release carries just what runs, credited in THIRD_PARTY.md:
    packages/bullshcript/{package.json,dist/**}          the sidecar runtime (ESM build)
    packages/gibbon/{package.json,dist-cjs/**}           the export's reader (CommonJS build)
    packages/poodle/{package.json,dist-cjs/**}           what gibbon requires
    node_modules/@blamnetwork/poodle/                    the same poodle files: gibbon requires it by name and a zip holds no links
    node_modules/@craftycodie/cstruct/{package.json,dist,dist-cjs}
    LICENSES/                                            each package's MIT notice and authors
  Declaration files, source maps and build info are left out. It never copies packages/fukugen-daihon (the restored
  mission scripts have no licence), .git, or any other node_modules, and it refuses if the source holds the one
  where it should not.
  The source must be the tiger checkout at 82c57cb with `npm run build` done for bullshcript and gibbon (ci.yml).
.EXAMPLE
  pwsh tools/release/tiger-trim.ps1 -TigerDir <tiger checkout> -Out <empty folder>
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$TigerDir,
    [Parameter(Mandatory)][string]$Out
)
$ErrorActionPreference = 'Stop'
function Fail([string]$m) { throw "tiger-trim: $m" }

$src = (Resolve-Path -LiteralPath $TigerDir).Path
if (Test-Path -LiteralPath $Out) { if (@(Get-ChildItem -LiteralPath $Out -Force).Count) { Fail "-Out must be empty or new: $Out" } }
New-Item -ItemType Directory -Force -Path $Out | Out-Null
$dst = (Resolve-Path -LiteralPath $Out).Path

# what to take: source folder (relative to the checkout) -> destination, with the sub-folders and files to keep
$parts = @(
    @{ From = 'packages/bullshcript'; To = 'packages/bullshcript'; Take = 'package.json', 'dist' }
    @{ From = 'packages/gibbon'; To = 'packages/gibbon'; Take = 'package.json', 'dist-cjs' }
    @{ From = 'packages/poodle'; To = 'packages/poodle'; Take = 'package.json', 'dist-cjs' }
    @{ From = 'packages/poodle'; To = 'node_modules/@blamnetwork/poodle'; Take = 'package.json', 'dist-cjs' }
    @{ From = 'node_modules/@craftycodie/cstruct'; To = 'node_modules/@craftycodie/cstruct'; Take = 'package.json', 'dist', 'dist-cjs' }
)
$skip = '(?i)\.d\.ts(\.map)?$|\.js\.map$|\.tsbuildinfo$'
foreach ($p in $parts) {
    $from = Join-Path $src $p.From
    foreach ($t in $p.Take) {
        $s = Join-Path $from $t
        if (-not (Test-Path -LiteralPath $s)) { Fail "missing $($p.From)/$t in the tiger checkout (build it: npm run build -w @blamnetwork/bullshcript -w @blamnetwork/gibbon)" }
        $d = Join-Path (Join-Path $dst $p.To) $t
        New-Item -ItemType Directory -Force -Path (Split-Path -Parent $d) | Out-Null
        Copy-Item -LiteralPath $s -Destination $d -Recurse
    }
}
Get-ChildItem -LiteralPath $dst -Recurse -File -Force | Where-Object { $_.Name -match $skip } | Remove-Item -Force

# Licences: the checkout's own MIT text (packages/rsat/LICENSE, "Copyright (c) 2026 Blam Network") covers the three tiger
# packages, whose package.json files say "license": "MIT"; cstruct is MIT by its package.json and ships no text.
$mitSrc = Join-Path $src 'packages/rsat/LICENSE'
if (-not (Test-Path -LiteralPath $mitSrc)) { Fail 'packages/rsat/LICENSE (the checkout MIT text) is missing' }
$lic = Join-Path $dst 'LICENSES'
New-Item -ItemType Directory -Force -Path $lic | Out-Null
$mit = [IO.File]::ReadAllText($mitSrc).Replace("`r`n", "`n")
$utf8 = New-Object System.Text.UTF8Encoding($false)
function Get-PkgJson([string]$rel) { Get-Content -Raw -LiteralPath (Join-Path $src "$rel/package.json") | ConvertFrom-Json }
foreach ($n in 'bullshcript', 'gibbon', 'poodle') {
    $j = Get-PkgJson "packages/$n"
    if ($j.license -ne 'MIT') { Fail "packages/$n is not MIT in its package.json ($($j.license))" }
    $txt = "$($j.name) $($j.version)`nLicence: MIT (package.json)`nAuthors: Blam Network, by Codie (craftycodie)`nSource: Blam Network's tiger repository (now private), checkout 82c57cb, packages/$n`n`n$mit"
    [IO.File]::WriteAllText((Join-Path $lic "$n.txt"), $txt, $utf8)
}
$cj = Get-PkgJson 'node_modules/@craftycodie/cstruct'
if ($cj.license -ne 'MIT') { Fail "cstruct is not MIT in its package.json ($($cj.license))" }
[IO.File]::WriteAllText((Join-Path $lic 'cstruct.txt'),
    "$($cj.name) $($cj.version)`nLicence: MIT (package.json); the package ships no licence text.`nAuthor: craftycodie`nSource: https://github.com/craftycodie/cstruct`n", $utf8)

# Nothing that must not ship may be in the result.
$bad = @(Get-ChildItem -LiteralPath $dst -Recurse -Force | Where-Object { $_.FullName.Substring($dst.Length) -match '(?i)fukugen|[\\/]\.git([\\/]|$)' })
if ($bad) { Fail "refusing: $($bad[0].FullName.Substring($dst.Length)) must not ship" }
$odd = @(Get-ChildItem -LiteralPath (Join-Path $dst 'node_modules') -Directory | Where-Object { $_.Name -notin '@blamnetwork', '@craftycodie' })
if ($odd) { Fail "unexpected node_modules folder: $($odd[0].Name)" }
Write-Host "tiger-trim: $((Get-ChildItem -LiteralPath $dst -Recurse -File -Force).Count) files, $([math]::Round(((Get-ChildItem -LiteralPath $dst -Recurse -File -Force | Measure-Object Length -Sum).Sum) / 1MB, 1)) MB -> $dst"
