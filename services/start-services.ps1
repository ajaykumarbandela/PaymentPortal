# Start all microservices for local development

Write-Host "🚀 Starting ExtraHand Payment Admin Microservices..." -ForegroundColor Cyan

# Build shared library
Write-Host "📦 Building shared library..." -ForegroundColor Yellow
Set-Location shared
npm install
npm run build
Set-Location ..

# Start services
Write-Host "🔧 Starting services with Docker Compose..." -ForegroundColor Yellow
docker-compose up -d

Write-Host ""
Write-Host "✅ Services started successfully!" -ForegroundColor Green
Write-Host ""
Write-Host "📊 Service URLs:" -ForegroundColor Cyan
Write-Host "  - Auth Service:     http://localhost:5001"
Write-Host "  - Payments Service: http://localhost:5002"
Write-Host "  - Refunds Service:  http://localhost:5003"
Write-Host "  - Webhook Service:  http://localhost:5006"
Write-Host ""
Write-Host "🗄️  Infrastructure:" -ForegroundColor Cyan
Write-Host "  - PostgreSQL:       localhost:5432"
Write-Host "  - Redis:            localhost:6379"
Write-Host ""
Write-Host "🔍 Check service health:" -ForegroundColor Yellow
Write-Host "  curl http://localhost:5001/health"
Write-Host "  curl http://localhost:5002/health"
Write-Host "  curl http://localhost:5003/health"
Write-Host "  curl http://localhost:5006/health"
Write-Host ""
Write-Host "📋 View logs:" -ForegroundColor Yellow
Write-Host "  docker-compose logs -f"
Write-Host ""