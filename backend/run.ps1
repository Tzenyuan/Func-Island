# Compiles and starts the Func Island Java backend on http://localhost:8787
# Usage (from this folder):  powershell -ExecutionPolicy Bypass -File run.ps1
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

# Pick up the ILMU key saved with [Environment]::SetEnvironmentVariable(...,'User') even in old terminals
if (-not $env:ILMUCODE_API_KEY) {
    $env:ILMUCODE_API_KEY = [Environment]::GetEnvironmentVariable('ILMUCODE_API_KEY', 'User')
}

if (Test-Path out) { Remove-Item -Recurse -Force out }
$sources = Get-ChildItem -Path src -Recurse -Filter *.java | ForEach-Object { $_.FullName }
javac -encoding UTF-8 -d out $sources
if ($LASTEXITCODE -ne 0) { throw 'Compilation failed' }

java "-Dfile.encoding=UTF-8" "-Dstdout.encoding=UTF-8" -cp out pulau.Server --port 8787 --data data --web ../frontend/dist
