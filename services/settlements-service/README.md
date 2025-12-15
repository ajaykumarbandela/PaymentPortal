# Settlements Service

Settlement tracking and reconciliation service for the ExtraHand payment platform.

## Overview

The Settlements Service handles:
- Tracking Razorpay settlements
- Reconciling settlements with payment records
- Generating settlement reports
- Managing vendor/partner payouts

## Features

- **Settlement Tracking**: Monitor Razorpay settlements in real-time
- **Reconciliation**: Daily reconciliation of settlements with payment records
- **Reporting**: Export settlement data in CSV/JSON formats
- **Audit Trail**: Complete history of settlement operations
- **Error Handling**: Robust error handling with retry mechanisms

## API Endpoints

### Settlements Management

- `GET /api/settlements` - List settlements with filters
- `GET /api/settlements/:id` - Get settlement details
- `POST /api/settlements/reconcile` - Trigger settlement reconciliation
- `GET /api/settlements/export` - Export settlements data

## Architecture

The service follows a microservice architecture pattern with:

- Express.js for HTTP routing
- Prisma ORM for database operations
- Redis for caching
- BullMQ for background job processing
- Shared libraries for common utilities

## Environment Variables

```bash
PORT=5004
DATABASE_URL=postgresql://user:password@localhost:5432/extrahand
REDIS_HOST=localhost
REDIS_PORT=6379
RAZORPAY_KEY_ID=your_key_id
RAZORPAY_KEY_SECRET=your_key_secret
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
docker build -t extrahand/settlements-service .

# Run container
docker run -p 5004:5004 extrahand/settlements-service
```