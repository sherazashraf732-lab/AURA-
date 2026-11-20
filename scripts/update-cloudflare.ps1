# Point Cloudflare Pages at the tunnel that is already running, then redeploy.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
try {
    $tunnel = 'https://' + (Invoke-RestMethod 'http://127.0.0.1:20241/quicktunnel' -TimeoutSec 5).hostname
} catch {
    throw 'No running tunnel found. Use "Start AURA" instead.'
}
Write-Host "Tunnel: $tunnel" -ForegroundColor Cyan
Set-Location "$root\apps\web"
$tunnel | npx wrangler pages secret put API_ORIGIN --project-name aura
if ($LASTEXITCODE -ne 0) { throw 'wrangler secret put failed (run "npx wrangler login" once)' }
npx wrangler pages deploy dist --project-name aura --commit-dirty=true
if ($LASTEXITCODE -ne 0) { throw 'wrangler pages deploy failed' }
Write-Host 'Cloudflare updated: https://aura-2ic.pages.dev' -ForegroundColor Green
