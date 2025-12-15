# Reporting Service

Analytics and reporting service for the ExtraHand payment platform.

## Overview

The Reporting Service provides:
- Real-time dashboard analytics
- Custom report generation
- KPI tracking
- Data export capabilities
- Trend analysis

## Features

- **Dashboard Analytics**: Real-time KPIs and metrics
- **Custom Reports**: Generate reports for specific periods
- **Data Visualization**: Time-series charts and graphs
- **Multiple Formats**: Export data in CSV, JSON, and PDF
- **Scheduled Reports**: Automated report generation and delivery

## API Endpoints

### Dashboard & Analytics

- `GET /api/reports/dashboard` - Get dashboard statistics
- `GET /api/reports/chart` - Get chart data for visualization
- `GET /api/reports/kpi/:kpi` - Get specific KPI data

### Report Generation

- `POST /api/reports/generate` - Generate a custom report
- `GET /api/reports/download/:id` - Download a generated report

## Architecture

The service follows a microservice architecture pattern with:

- Express.js for HTTP routing
- Prisma ORM for database operations
- Redis for caching
- Shared libraries for common utilities

## Environment Variables

```bash
PORT=5005
DATABASE_URL=postgresql://user:password@localhost:5432/extrahand
REDIS_HOST=localhost
REDIS_PORT=6379
JWT_SECRET=your_jwt_secret
```

## Development

```bash
# Install dependencies
npm install

# Run in development mode
npm run dev

# Build for production
npm run build

# Run in production mode
npm start
```

## Docker

```bash
# Build Docker image
docker build -t extrahand/reporting-service .

# Run container
docker run -p 5005:5005 extrahand/reporting-service
```