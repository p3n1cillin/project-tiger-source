# SPDX-License-Identifier: GPL-2.0-or-later
#requires -Version 7.3
<#
.SYNOPSIS
  Packs the trimmed tiger runtime into the deterministic zip the release workflow downloads: tiger-trim-<sha7>.zip.
.DESCRIPTION
  Runs tools/release/tiger-trim.ps1 on a built tiger checkout, then writes the result as a zip with sorted entries, fixed
  timestamps (2000-01-01), fixed file modes and LF text (CRLF in .js/.json/.txt/.md is turned into LF), so the same checkout always
  gives the same bytes. The zip root is the trim's layout (packages/, node_modules/, LICENSES/), no top folder.
  Host the zip as a release asset and set the repository variables TIGER_TRIM_URL and TIGER_TRIM_SHA256 (this script prints
  the hash); New-TesterRelease.ps1 takes it with -TigerTrimZip and -TigerTrimSha256.
.EXAMPLE
  pwsh tools/release/make-tiger-trim-zip.ps1 -TigerDir <tiger checkout at 82c57cb, built> -Out <folder>
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$TigerDir,
    [Parameter(Mandatory)][string]$Out
)
$ErrorActionPreference = 'Stop'
function Fail([string]$m) { throw "make-tiger-trim-zip: $m" }

$gitOut = @(& git -C $TigerDir rev-parse --short=7 HEAD 2>$null)
$gitCode = $LASTEXITCODE
$sha = [string]($gitOut | Select-Object -First 1)
if ($gitCode -ne 0 -or $sha -notmatch '^[0-9a-f]{7}$') { Fail "$TigerDir is not a git checkout (the zip is named after its commit)" }
$work = Join-Path ([IO.Path]::GetTempPath()) "d1-tigerzip-$([guid]::NewGuid().ToString('N'))"
try {
    & (Join-Path $PSScriptRoot 'tiger-trim.ps1') -TigerDir $TigerDir -Out $work | Out-Host
    $files = @(Get-ChildItem -LiteralPath $work -Recurse -File -Force | ForEach-Object { [pscustomobject]@{ Name = ($_.FullName.Substring($work.Length).TrimStart('\', '/') -replace '\\', '/'); Path = $_.FullName } })
    $byName = @{}; foreach ($f in $files) { $byName[$f.Name] = $f }
    $names = [string[]]@($byName.Keys); [Array]::Sort($names, [StringComparer]::Ordinal)   # ordinal, not the culture's order
    $files = @($names | ForEach-Object { $byName[$_] })
    New-Item -ItemType Directory -Force -Path $Out | Out-Null
    $zip = Join-Path (Resolve-Path -LiteralPath $Out).Path "tiger-trim-$sha.zip"
    if (Test-Path -LiteralPath $zip) { Remove-Item -LiteralPath $zip -Force }
    Add-Type -AssemblyName System.IO.Compression
    $fs = [IO.File]::Create($zip)
    try {
        $za = New-Object IO.Compression.ZipArchive($fs, [IO.Compression.ZipArchiveMode]::Create)
        try {
            foreach ($f in $files) {
                $e = $za.CreateEntry($f.Name, [IO.Compression.CompressionLevel]::Optimal)
                $e.LastWriteTime = [DateTimeOffset]::new(2000, 1, 1, 0, 0, 0, [TimeSpan]::Zero)
                $e.ExternalAttributes = (0x81A4 -shl 16)   # a regular file, mode 0644, whatever OS made the zip
                $bytes = [IO.File]::ReadAllBytes($f.Path)
                if ($f.Name -match '(?i)\.(js|cjs|mjs|json|txt|md)$') {
                    # a Windows checkout has CRLF in its text files: the zip is LF, so the same checkout gives the same bytes anywhere
                    $bytes = [Text.Encoding]::UTF8.GetBytes([Text.Encoding]::UTF8.GetString($bytes).Replace("`r`n", "`n"))
                }
                $o = $e.Open()
                try { $o.Write($bytes, 0, $bytes.Length) } finally { $o.Dispose() }
            }
        } finally { $za.Dispose() }
    } finally { $fs.Dispose() }
    $h = (Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash.ToLowerInvariant()
    Write-Host $zip
    Write-Host "TIGER_TRIM_SHA256=$h"
    Write-Host "$($files.Count) files; host $(Split-Path -Leaf $zip) and set TIGER_TRIM_URL and TIGER_TRIM_SHA256"
} finally { if (Test-Path -LiteralPath $work) { Remove-Item -LiteralPath $work -Recurse -Force } }
