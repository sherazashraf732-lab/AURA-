# One-click start for the AURA beta after a reboot:
#   API (local, Neon DB) -> new Cloudflare quick tunnel -> update Pages API_ORIGIN -> redeploy -> check.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$site = 'https://aura-2ic.pages.dev'
$project = 'aura'

function Wait-Until([scriptblock]$test, [int]$seconds, [string]$what) {
    for ($i = 0; $i -lt $seconds; $i += 2) {
        try { if (& $test) { return } } catch {}
        Start-Sleep -Seconds 2
    }
    throw "Timed out waiting for $what"
}

Write-Host '1/5 Starting the API...' -ForegroundColor Cyan
$apiUp = { (Invoke-WebRequest 'http://127.0.0.1:8000/api/v1/health' -UseBasicParsing -TimeoutSec 3).StatusCode -eq 200 }
if (-not (& { try { & $apiUp } catch { $false } })) {
    Start-Process powershell -WindowStyle Minimized -ArgumentList '-NoExit', '-Command',
        "Set-Location '$root\backend'; uv run uvicorn app.main:app --host 127.0.0.1 --port 8000"
    Wait-Until $apiUp 90 'the API'
}

Write-Host '2/5 Starting a fresh tunnel...' -ForegroundColor Cyan
Get-Process cloudflared -ErrorAction SilentlyContinue | Stop-Process -Force  # old tunnels die after sleep/reboot
Start-Process cloudflared -WindowStyle Minimized -ArgumentList 'tunnel', '--url', 'http://localhost:8000', '--metrics', '127.0.0.1:20241'
$script:tunnel = $null
Wait-Until {
    $script:tunnel = 'https://' + (Invoke-RestMethod 'http://127.0.0.1:20241/quicktunnel' -TimeoutSec 3).hostname
    (Invoke-WebRequest "$($script:tunnel)/api/v1/health" -UseBasicParsing -TimeoutSec 10).StatusCode -eq 200
} 120 'the tunnel'
Write-Host "    Tunnel: $($script:tunnel)"

Write-Host '3/5 Updating Cloudflare Pages API_ORIGIN...' -ForegroundColor Cyan
Set-Location "$root\apps\web"
$script:tunnel | npx wrangler pages secret put API_ORIGIN --project-name $project
if ($LASTEXITCODE -ne 0) { throw 'wrangler secret put failed (run "npx wrangler login" once)' }

Write-Host '4/5 Deploying the website...' -ForegroundColor Cyan
if (-not (Test-Path "$root\apps\web\dist\index.html")) { npm run build }
npx wrangler pages deploy dist --project-name $project --commit-dirty=true
if ($LASTEXITCODE -ne 0) { throw 'wrangler pages deploy failed' }

Write-Host '5/5 Checking the live site...' -ForegroundColor Cyan
Wait-Until { (Invoke-RestMethod "$site/api/v1/health/ready" -TimeoutSec 15).status -eq 'ready' } 120 'the live site'
Write-Host "AURA is live: $site  (keep the API and tunnel windows open)" -ForegroundColor Green
Start-Process $site
