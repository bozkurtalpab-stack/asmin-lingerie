param(
  [switch]$MockOnly
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

Write-Host "[1/2] Running security, BOM, brand & JS syntax audit..." -ForegroundColor Cyan
python .\scripts\audit.py
if ($LASTEXITCODE -ne 0) {
  exit $LASTEXITCODE
}

Write-Host "[2/2] Running Playwright automated QA suite..." -ForegroundColor Cyan
if ($MockOnly) {
  npm --prefix .\tests run test:mock
} else {
  npm --prefix .\tests test
}
exit $LASTEXITCODE
