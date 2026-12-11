[CmdletBinding()]
param([switch]$SkipSeed)
$ErrorActionPreference = 'Stop'

function Run-Native {
    param([string]$Command, [string[]]$Arguments)
    & $Command @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "$Command failed with exit code $LASTEXITCODE."
    }
}

function Wait-HotelService {
    param([int]$Port, [System.Diagnostics.Process]$Process)
    for ($attempt = 0; $attempt -lt 45; $attempt++) {
        if ($Process.HasExited) {
            throw "The service on port $Port stopped. See the logs in hotel-backend\target."
        }
        try {
            $health = Invoke-RestMethod "http://127.0.0.1:$Port/actuator/health" -TimeoutSec 2
            if ($health.status -eq 'UP') { return }
        }
        catch { Start-Sleep -Seconds 1 }
    }
    throw "The service on port $Port did not become healthy. See hotel-backend\target."
}

$backend = Join-Path $PSScriptRoot 'hotel-backend'
$frontend = Join-Path $PSScriptRoot 'hotel-frontend'
$services = @()
$previousMode = $env:VITE_HOTEL_MODE
foreach ($command in @('docker', 'java', 'mvn.cmd', 'npm.cmd')) {
    Get-Command $command -ErrorAction Stop | Out-Null
}
Push-Location $PSScriptRoot
try {
    Set-Location $backend
    Run-Native 'docker' @('compose', 'up', '-d', '--wait')
    Run-Native 'docker' @('compose', 'exec', '-T', 'kafka', '/opt/kafka/bin/kafka-topics.sh',
        '--bootstrap-server', 'localhost:9092', '--create', '--if-not-exists',
        '--topic', 'hotel.reservations.events.v1', '--partitions', '3', '--replication-factor', '1')
    Run-Native 'mvn.cmd' @('-B', 'package')
    $logs = New-Item -ItemType Directory -Path (Join-Path $backend 'target') -Force

    foreach ($service in @('reservations', 'arrivals')) {
        $jar = Join-Path $backend "$service\target\$service-0.1.0.jar"
        $process = Start-Process -FilePath 'java' -ArgumentList @('-jar', ('"' + $jar + '"')) -PassThru -NoNewWindow -WorkingDirectory $backend -RedirectStandardOutput (Join-Path $logs.FullName "$service.log") -RedirectStandardError (Join-Path $logs.FullName "$service.error.log")
        $services += $process
        $port = if ($service -eq 'reservations') { 8081 } else { 8082 }
        Wait-HotelService $port $process
    }

    if (-not $SkipSeed) {
        Get-Content -Raw (Join-Path $backend 'dev\seed.sql') |
            & docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U reservations -d reservations
        if ($LASTEXITCODE -ne 0) { throw 'Loading sample room inventory failed.' }
    }

    Set-Location $frontend
    Run-Native 'npm.cmd' @('ci')
    $env:VITE_HOTEL_MODE = 'live'
    Write-Host 'Open http://127.0.0.1:5173 after Vite reports ready. Press Ctrl+C to stop.'
    Run-Native 'npm.cmd' @('run', 'dev')
}
finally {
    if ($null -eq $previousMode) {
        Remove-Item Env:VITE_HOTEL_MODE -ErrorAction SilentlyContinue
    } else {
        $env:VITE_HOTEL_MODE = $previousMode
    }
    foreach ($process in $services) {
        if (-not $process.HasExited) {
            Stop-Process -Id $process.Id -ErrorAction SilentlyContinue
        }
    }
    Pop-Location
}
