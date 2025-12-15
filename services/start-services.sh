#!/bin/bash

# Start all microservices for local development

echo "🚀 Starting ExtraHand Payment Admin Microservices..."

# Build shared library
echo "📦 Building shared library..."
cd shared
npm install
npm run build
cd ..

# Start services
echo "🔧 Starting services with Docker Compose..."
docker-compose up -d

echo ""
echo "✅ Services started successfully!"
echo ""
echo "📊 Service URLs:"
echo "  - Auth Service:     http://localhost:5001"
echo "  - Payments Service: http://localhost:5002"
echo "  - Refunds Service:  http://localhost:5003"
echo "  - Webhook Service:  http://localhost:5006"
echo ""
echo "🗄️  Infrastructure:"
echo "  - PostgreSQL:       localhost:5432"
echo "  - Redis:            localhost:6379"
echo ""
echo "🔍 Check service health:"
echo "  curl http://localhost:5001/health"
echo "  curl http://localhost:5002/health"
echo "  curl http://localhost:5003/health"
echo "  curl http://localhost:5006/health"
echo ""
echo "📋 View logs:"
echo "  docker-compose logs -f"
echo ""
