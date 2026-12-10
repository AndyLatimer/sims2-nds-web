# Sims DS Expansion Toolkit - shared environment for PowerShell scripts.
$ErrorActionPreference = 'Stop'
$S2X_ROOT = Split-Path -Parent $PSScriptRoot
$S2X_EDITOR = Join-Path $S2X_ROOT 'external\sims-2-ds-editor\godot'
$S2X_PY = Join-Path $S2X_ROOT '.venv\Scripts\python.exe'
$S2X_GODOT = (Get-ChildItem "$env:LOCALAPPDATA\Microsoft\WinGet\Packages\GodotEngine*" -Recurse -Filter '*_console.exe' -ErrorAction SilentlyContinue | Select-Object -First 1).FullName
if (-not $S2X_GODOT) { $S2X_GODOT = (Get-Command godot -ErrorAction SilentlyContinue).Source }
if ($env:S2X_ROM) { $S2X_ROM = $env:S2X_ROM } else { $S2X_ROM = (Get-ChildItem (Join-Path $S2X_ROOT 'roms') -Filter *.nds | Select-Object -First 1).FullName }

function Invoke-S2XGodot([string]$script, [string[]]$rest) {
    $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
    & $S2X_GODOT --headless --path $S2X_EDITOR --script "res://s2x/$script" -- @rest 2>&1 |
        Where-Object { "$_" -notmatch 'Leaked|utilities\.cpp|RID alloc|ObjectDB|object\.cpp|PagedAllocator|paged_allocator|^\s*$|Godot Engine v' } |
        ForEach-Object { "$_" }
    $code = $LASTEXITCODE
    $ErrorActionPreference = $old
    return $code
}
