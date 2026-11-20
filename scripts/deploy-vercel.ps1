# One-time deploy of AURA to Vercel (free Hobby plan): website + API on one permanent link.
# After this, nothing needs to run on this laptop. Secrets are read from local .env files and sent
# straight to Vercel; they are never printed.
Start-Transcript "$env:TEMP\aura-deploy-log.txt" -Force | Out-Null  # no secret values are ever printed
$ErrorActionPreference = 'Continue'  # native tools write progress to stderr; exit codes are checked instead
$root = Split-Path -Parent $PSScriptRoot
$project = 'aura-ai-powerhouse'
$site = "https://$project.vercel.app"
Set-Location $root
# Use an installed CLI: 'npx vercel@latest' can hang for many minutes while downloading.
if (-not ((vercel --version 2>$null) -match '^4[89]\.')) {
    Write-Host 'Installing the Vercel CLI (one time)...' -ForegroundColor Cyan
    npm install -g vercel@48 --no-fund --no-audit  # newer CLIs download a large binary that stalls here
}
function Vc { vercel @args }

function Read-EnvFile([string]$path) {
    $vars = [ordered]@{}
    if (Test-Path $path) {
        foreach ($line in Get-Content $path) {
            if ($line -match '^\s*([A-Z0-9_]+)\s*=\s*(.*)$' -and $matches[2].Trim()) {
                $vars[$matches[1]] = $matches[2].Trim().Trim('"').Trim("'")
            }
        }
    }
    return $vars
}

Write-Host '1/5 Vercel sign-in (a browser page may open: click Confirm / Allow there)...' -ForegroundColor Cyan
Vc whoami
if ($LASTEXITCODE -ne 0) {
    Vc login
    Vc whoami
    if ($LASTEXITCODE -ne 0) { throw 'Vercel sign-in did not finish. Run this again and approve the sign-in in the browser.' }
}

Write-Host '2/5 Linking the project...' -ForegroundColor Cyan
Vc project add $project 2>$null | Out-Null  # fine if it already exists
$saved = Get-Content "$root\.env.local" -Raw -ErrorAction SilentlyContinue
Vc link --yes --project $project
if ($saved) { [IO.File]::WriteAllText("$root\.env.local", $saved) }  # 'vercel link' overwrites .env.local; keep the Neon URLs
if (-not (Test-Path "$root\.vercel\project.json")) { $LASTEXITCODE = 1 }
if ($LASTEXITCODE -ne 0) { throw 'vercel link failed' }

Write-Host '3/5 Saving settings and keys on Vercel (values are not shown)...' -ForegroundColor Cyan
$envs = Read-EnvFile "$root\backend\.env"
$neon = Read-EnvFile "$root\.env.local"
if ($neon['DATABASE_URL']) { $envs['DATABASE_URL'] = $neon['DATABASE_URL'] }  # Neon, not the local DB
if ($envs['DATABASE_URL'] -match 'localhost|127\.0\.0\.1') { throw 'No Neon DATABASE_URL found in .env.local' }
$envs.Remove('OLLAMA_URL')  # Ollama runs on this laptop; the hosted site cannot reach it
$envs['APP_ENV'] = 'production'
$envs['APP_URL'] = $site
$envs['CORS_ORIGINS'] = "[`"$site`",`"https://aura-2ic.pages.dev`"]"
foreach ($name in $envs.Keys) {
    Vc env rm $name production --yes 2>$null | Out-Null
    $tmp = [IO.Path]::GetTempFileName()
    [IO.File]::WriteAllText($tmp, $envs[$name])  # no trailing newline in the stored value
    cmd /c "vercel env add $name production < `"$tmp`"" 2>$null | Out-Null
    $code = $LASTEXITCODE
    Remove-Item $tmp -Force
    if ($code -ne 0) { throw "Could not save $name on Vercel" }
    Write-Host "    saved $name"
}

Write-Host '4/5 Deploying (takes 2-4 minutes)...' -ForegroundColor Cyan
Push-Location "$root\apps\web"; npm run build; $b = $LASTEXITCODE; Pop-Location
if ($b -ne 0) { throw 'website build failed' }
cmd /c "vercel deploy --prod --yes > `"$env:TEMP\aura-vercel-deploy.txt`" 2>&1"
$code = $LASTEXITCODE
Get-Content "$env:TEMP\aura-vercel-deploy.txt" | Select-Object -Last 15
if ($code -ne 0) { throw 'vercel deploy failed (details saved for Claude)' }

Write-Host '5/5 Checking the live site...' -ForegroundColor Cyan
$ok = $false
for ($i = 0; $i -lt 30 -and -not $ok; $i++) {
    try { $ok = (Invoke-RestMethod "$site/api/v1/health/ready" -TimeoutSec 30).status -eq 'ready' } catch { Start-Sleep 5 }
}
if (-not $ok) { throw "Deployed, but $site/api/v1/health/ready is not ready yet. Send me a screenshot." }

# Keep the old Cloudflare link working too, now pointing at Vercel instead of the laptop tunnel.
try {
    Set-Location "$root\apps\web"
    $site | npx wrangler pages secret put API_ORIGIN --project-name aura | Out-Null
    npx wrangler pages deploy dist --project-name aura --commit-dirty=true | Out-Null
} catch { Write-Host '    (Cloudflare link not updated; the Vercel link works on its own)' }

Write-Host "AURA is live for good: $site  (you can close this window and turn the laptop off)" -ForegroundColor Green
Start-Process $site
Read-Host 'Press Enter to close'
