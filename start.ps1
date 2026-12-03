# One-click start for Func Island: builds the React app (first time only) and runs the Java backend.
# Then open http://localhost:8787
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

if (-not (Test-Path 'frontend/dist/index.html')) {
    Write-Host 'Building frontend (first run)...'
    Push-Location frontend
    if (-not (Test-Path node_modules)) { npm install --no-audit --no-fund }
    npx vite build
    Pop-Location
}

& powershell -ExecutionPolicy Bypass -File backend/run.ps1
