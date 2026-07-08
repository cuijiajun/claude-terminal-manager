param(
  [ValidateSet("portable", "dir")]
  [string] $Target = "portable"
)

$ErrorActionPreference = "Stop"

# electron-builder may hang on `npm prefix -w` when it is launched inside
# npm's lifecycle environment on this machine. Clear npm_* variables before
# invoking electron-builder, while still allowing this script to be called by
# `npm run dist`.
Get-ChildItem Env: |
  Where-Object { $_.Name -like "npm_*" } |
  ForEach-Object { Remove-Item -LiteralPath "Env:$($_.Name)" -ErrorAction SilentlyContinue }

& npm run build
if ($LASTEXITCODE -ne 0) {
  exit $LASTEXITCODE
}

$builder = Join-Path $PSScriptRoot "..\node_modules\.bin\electron-builder.cmd"
$electronDist = Join-Path $PSScriptRoot "..\node_modules\electron\dist"
$commonArgs = @(
  "--win",
  $Target,
  "--x64",
  "--config.npmRebuild=false",
  "--config.electronDist=$electronDist",
  "--publish=never"
)

if ($Target -eq "portable") {
  & $builder @commonArgs "--config.compression=store"
} else {
  & $builder @commonArgs
}

exit $LASTEXITCODE
