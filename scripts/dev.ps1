param(
  [int]$Port = 8791
)

$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

Write-Host "Asmin Lingerie yerel sunucu baslatiliyor..." -ForegroundColor Magenta
Write-Host "  Panel  : http://127.0.0.1:$Port/" -ForegroundColor Cyan
Write-Host "  Vitrin : http://127.0.0.1:$Port/vitrin.html" -ForegroundColor Cyan
Write-Host "Durdurmak icin Ctrl+C." -ForegroundColor DarkGray

python -m http.server $Port --bind 127.0.0.1
