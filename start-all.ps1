# ExtraHand Admin Portal - Start All Services
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "ExtraHand Admin Portal - Starting Services" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Note: This script assumes PostgreSQL and Redis are already running
# You can use Docker Desktop or install them separately

Write-Host "📝 Note: Please ensure PostgreSQL and Redis are running before continuing" -ForegroundColor Yellow
Write-Host ""

# Start Admin UI (Frontend)
Write-Host "🚀 Starting Admin UI (Next.js) on port 3002..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\admin-ui'; npm run dev"

Start-Sleep -Seconds 2

Write-Host ""
Write-Host "✅ Admin UI started at http://localhost:3002" -ForegroundColor Green
Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "All services started successfully!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "📊 Access Points:" -ForegroundColor Cyan
Write-Host "  - Admin UI:    http://localhost:3002" -ForegroundColor White
Write-Host ""
Write-Host "🛑 To stop services, close the PowerShell windows" -ForegroundColor Yellow
Write-Host ""
