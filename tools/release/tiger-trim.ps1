# SPDX-License-Identifier: GPL-2.0-or-later
#requires -Version 7.3
<#
.SYNOPSIS
  Makes, or checks, the trimmed tiger runtime (MIT) that the tester release carries at bin/tiger/.
.DESCRIPTION
  The mission-script sidecar needs BullShcript, and the content export needs gibbon, poodle and cstruct. Upstream
  (Blam Network's tiger) is private now, so the release carries just what runs, credited in THIRD_PARTY.md.

  Make:   tiger-trim.ps1 -TigerDir <built tiger checkout at 82c57cb> -Out <empty folder>
  Check:  tiger-trim.ps1 -CheckDir <a trim folder, e.g. unpacked from tiger-trim-<sha7>.zip>
  The layout mirrors the checkout, so the sidecar's and the export's lookups work unchanged:
    packages/bullshcript/{package.json,dist/**}          the sidecar runtime (ESM build)
    packages/gibbon/{package.json,dist-cjs/**}           the export's reader (CommonJS build)
    packages/poodle/{package.json,dist-cjs/**}           what gibbon requires
    node_modules/@blamnetwork/poodle/                    the same poodle files: gibbon requires it by name and a zip holds no links
    node_modules/@craftycodie/cstruct/{package.json,dist,dist-cjs}
    LICENSES/                                            each package's MIT notice
  Declaration files, source maps and build info are left out. It never copies packages/fukugen-daihon (the restored
  mission scripts have no licence), .git, or any other node_modules. -CheckDir refuses a folder that holds anything
  else, lacks a runtime file or a notice, or holds fukugen-daihon.
  tools/release/make-tiger-trim-zip.ps1 packs the result into the zip CI takes.
.EXAMPLE
  pwsh tools/release/tiger-trim.ps1 -TigerDir <tiger checkout> -Out <empty folder>
#>
[CmdletBinding(DefaultParameterSetName = 'Make')]
param(
    [Parameter(Mandatory, ParameterSetName = 'Make')][string]$TigerDir,
    [Parameter(Mandatory, ParameterSetName = 'Make')][string]$Out,
    [Parameter(Mandatory, ParameterSetName = 'Check')][string]$CheckDir
)
$ErrorActionPreference = 'Stop'
function Fail([string]$m) { throw "tiger-trim: $m" }

# What the sidecar and the export open at run time: a trim without one of these is not a trim.
$Required = @(
    'packages/bullshcript/package.json', 'packages/bullshcript/dist/versions/destiny1',
    'packages/gibbon/package.json', 'packages/gibbon/dist-cjs',
    'packages/poodle/package.json', 'packages/poodle/dist-cjs',
    'node_modules/@blamnetwork/poodle/package.json', 'node_modules/@blamnetwork/poodle/dist-cjs',
    'node_modules/@craftycodie/cstruct/package.json', 'node_modules/@craftycodie/cstruct/dist-cjs',
    'LICENSES/bullshcript.txt', 'LICENSES/gibbon.txt', 'LICENSES/poodle.txt', 'LICENSES/cstruct.txt')

# The repository url a package.json names (a string, or an object with a url), or a failure: a notice must not guess it.
function Get-RepoUrl($j) {
    $u = if ($j.repository -is [string]) { $j.repository } elseif ($j.repository.url) { $j.repository.url } else { $null }
    if (-not $u) { Fail "$($j.name) names no repository in its package.json: the cstruct notice needs updating" }
    $u
}

function Test-TigerTrim([string]$dir) {
    $dir = (Resolve-Path -LiteralPath $dir).Path
    foreach ($r in $Required) { if (-not (Test-Path -LiteralPath (Join-Path $dir $r))) { Fail "the trim has no $r" } }
    $rel = @(Get-ChildItem -LiteralPath $dir -Recurse -Force | ForEach-Object { $_.FullName.Substring($dir.Length).TrimStart('\', '/') -replace '\\', '/' })
    $bad = @($rel | Where-Object { $_ -match '(?i)fukugen|(^|/)\.git(/|$)' })
    if ($bad) { Fail "refusing: $($bad[0]) must not ship" }
    $top = @(Get-ChildItem -LiteralPath $dir -Force | ForEach-Object { $_.Name })
    $oddTop = @($top | Where-Object { $_ -notin 'packages', 'node_modules', 'LICENSES' })
    if ($oddTop) { Fail "unexpected top-level entry: $($oddTop[0])" }
    $oddPkg = @(Get-ChildItem -LiteralPath (Join-Path $dir 'packages') -Force | Where-Object { $_.Name -notin 'bullshcript', 'gibbon', 'poodle' })
    if ($oddPkg) { Fail "unexpected packages/$($oddPkg[0].Name)" }
    $oddNm = @(Get-ChildItem -LiteralPath (Join-Path $dir 'node_modules') -Force | Where-Object { $_.Name -notin '@blamnetwork', '@craftycodie' })
    if ($oddNm) { Fail "unexpected node_modules/$($oddNm[0].Name)" }
    if (@(Get-ChildItem -LiteralPath (Join-Path $dir 'node_modules/@blamnetwork') -Force).Name -ne 'poodle') { Fail 'node_modules/@blamnetwork holds more than poodle' }
    if (@(Get-ChildItem -LiteralPath (Join-Path $dir 'node_modules/@craftycodie') -Force).Name -ne 'cstruct') { Fail 'node_modules/@craftycodie holds more than cstruct' }
    # every package.json must say MIT, and each notice must hold the MIT text and the exact wording below
    foreach ($p in @{ bullshcript = 'packages/bullshcript'; gibbon = 'packages/gibbon'; poodle = 'packages/poodle'; cstruct = 'node_modules/@craftycodie/cstruct' }.GetEnumerator()) {
        $j = Get-Content -Raw -LiteralPath (Join-Path $dir "$($p.Value)/package.json") | ConvertFrom-Json
        if ($j.license -ne 'MIT') { Fail "$($p.Key) is not MIT in its package.json ($($j.license))" }
        $n = [IO.File]::ReadAllText((Join-Path $dir "LICENSES/$($p.Key).txt"))
        if ($n -notmatch 'Permission is hereby granted, free of charge' -or $n -notmatch '(?m)^Copyright \(c\) ') { Fail "LICENSES/$($p.Key).txt does not hold the MIT text" }
        $want = if ($p.Key -eq 'cstruct') { "Licensed MIT per its package.json (repository: $(Get-RepoUrl $j)); no licence text is shipped with it." } else { 'Licensed MIT per its package.json. The upstream repository ships no LICENSE file for this package; the MIT text below is the one in the same repository''s packages/rsat/LICENSE.' }
        if (-not $n.Contains($want)) { Fail "LICENSES/$($p.Key).txt lacks the exact notice wording" }
    }
}

if ($PSCmdlet.ParameterSetName -eq 'Check') { Test-TigerTrim $CheckDir; Write-Host "tiger-trim: $CheckDir is a valid trim"; return }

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

# Notices, worded exactly, and only what the source shows. The checkout has one MIT text, packages/rsat/LICENSE ("Copyright
# (c) 2026 Blam Network"); bullshcript, gibbon and poodle say MIT in their package.json and ship no licence file of their own.
# cstruct says MIT, names its repository, ships no licence file, and names no author or year, so its copy says "the cstruct
# authors". The facts are checked here; if one changes, the notice wording below needs updating, so the trim stops.
function Assert-NoLicenceFile([string]$rel) {
    $f = @(Get-ChildItem -LiteralPath (Join-Path $src $rel) -File -Force | Where-Object { $_.Name -match '(?i)^(licen[sc]e|copying|unlicen[sc]e)' })
    if ($f) { Fail "$rel now ships $($f[0].Name): the notice wording in tiger-trim.ps1 and THIRD_PARTY.md needs updating" }
}
$mitSrc = Join-Path $src 'packages/rsat/LICENSE'
if (-not (Test-Path -LiteralPath $mitSrc)) { Fail 'packages/rsat/LICENSE (the checkout MIT text) is missing' }
$mit = [IO.File]::ReadAllText($mitSrc).Replace("`r`n", "`n")
if ($mit -notmatch '(?m)^Copyright \(c\) .*$') { Fail 'packages/rsat/LICENSE has no copyright line' }
$lic = Join-Path $dst 'LICENSES'
New-Item -ItemType Directory -Force -Path $lic | Out-Null
$utf8 = New-Object System.Text.UTF8Encoding($false)
function Get-PkgJson([string]$rel) { Get-Content -Raw -LiteralPath (Join-Path $src "$rel/package.json") | ConvertFrom-Json }
foreach ($n in 'bullshcript', 'gibbon', 'poodle') {
    $j = Get-PkgJson "packages/$n"
    if ($j.license -ne 'MIT') { Fail "packages/$n is not MIT in its package.json ($($j.license)): the notice wording needs updating" }
    Assert-NoLicenceFile "packages/$n"
    $txt = "$($j.name) $($j.version)`nLicensed MIT per its package.json. The upstream repository ships no LICENSE file for this package; the MIT text below is the one in the same repository's packages/rsat/LICENSE.`nSource: Blam Network's tiger repository (public until December 2026, private now), checkout 82c57cb, packages/$n`n`n$mit"
    [IO.File]::WriteAllText((Join-Path $lic "$n.txt"), $txt, $utf8)
}
$cj = Get-PkgJson 'node_modules/@craftycodie/cstruct'
if ($cj.license -ne 'MIT') { Fail "cstruct is not MIT in its package.json ($($cj.license)): the notice wording needs updating" }
Assert-NoLicenceFile 'node_modules/@craftycodie/cstruct'
if ($cj.author) { Fail 'cstruct now names an author in its package.json: the notice wording needs updating' }
$cmit = [regex]::Replace($mit, '(?m)^Copyright \(c\) .*$', 'Copyright (c) the cstruct authors')
$cu = Get-RepoUrl $cj
[IO.File]::WriteAllText((Join-Path $lic 'cstruct.txt'),
    "$($cj.name) $($cj.version)`nLicensed MIT per its package.json (repository: $cu); no licence text is shipped with it.`n`n$cmit", $utf8)

Test-TigerTrim $dst
Write-Host "tiger-trim: $((Get-ChildItem -LiteralPath $dst -Recurse -File -Force).Count) files, $([math]::Round(((Get-ChildItem -LiteralPath $dst -Recurse -File -Force | Measure-Object Length -Sum).Sum) / 1MB, 1)) MB -> $dst"
