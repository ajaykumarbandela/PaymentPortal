# ExtraHand Admin Portal

> Production-Grade Financial Management Dashboard for the ExtraHand Platform

[![Build Status](https://github.com/extrahand/admin-portal/workflows/CI/badge.svg)](https://github.com/extrahand/admin-portal/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

## Overview

The ExtraHand Admin Portal is a comprehensive payment management system built with:
- **Frontend**: Next.js 14, React 18, Tailwind CSS, TypeScript
- **Backend**: Node.js microservices, Express, Prisma ORM
- **Database**: PostgreSQL (Neon DB for production)
- **Payment Gateway**: Razorpay
- **Caching/Queue**: Redis, BullMQ

## Features

- **Financial Reporting** - Real-time dashboards and analytics
- **Payment Management** - View, search, and filter all transactions
- **Refund Processing** - Multi-approval workflow for refunds
- **Settlement Tracking** - Reconciliation with bank statements
- **Dispute Management** - Handle chargebacks and evidence submission
- **Payout Management** - Vendor payment processing
- **Report Generation** - PDF/CSV/XLSX exports with scheduling
- **Role-Based Access** - Super Admin, Finance, Operations, Viewer roles
- **Real-time Updates** - WebSocket-based live notifications
- **Audit Logging** - Complete audit trail for all actions

## Quick Start

### Prerequisites

- Node.js 18.x or higher
- PostgreSQL 14+ (or use Docker)
- Redis 7.x
- Razorpay Test Account

### Installation

```bash
# Clone repository
git clone https://github.com/your-org/extrahand-admin.git
cd extrahand-admin/Adminportal

# Install dependencies
npm install

# Install admin-ui dependencies
cd admin-ui && npm install && cd ..

# Install services dependencies
cd services && npm install && cd ..
```

### Environment Setup

```bash
# Copy environment files
cp services/.env.example services/.env
cp admin-ui/.env.example admin-ui/.env.local

# Edit with your configuration
# See docs/INTEGRATION_CHECKLIST.md for all variables
```

### Database Setup

```bash
# Using Docker (recommended)
docker-compose -f services/docker-compose.yml up -d postgres redis

# Run migrations
cd services && npx prisma migrate deploy

# Seed initial data
npx prisma db seed
```

### Start Development

```bash
# Start all services (from Adminportal root)
npm run dev

# Or start individually:
# Terminal 1: Backend services
cd services && npm run dev

# Terminal 2: Admin UI
cd admin-ui && npm run dev
```

### Access the Application

- **Admin UI**: http://localhost:3002
- **API Gateway**: http://localhost:5000
- **API Docs**: http://localhost:5000/docs

## Project Structure

```
Adminportal/
├── admin-ui/              # Next.js frontend
│   ├── src/
│   │   ├── app/          # App router pages
│   │   ├── components/   # React components
│   │   ├── lib/          # Utilities and API client
│   │   └── middleware.ts # Route protection
│   └── package.json
│
├── services/              # Backend microservices
│   ├── auth-service/     # Authentication (port 5001)
│   ├── payments-service/ # Payment processing (port 5002)
│   ├── refunds-service/  # Refund management (port 5003)
│   ├── settlements-service/ # Settlements (port 5004)
│   ├── payouts-service/  # Vendor payouts (port 5005)
│   ├── webhook-service/  # Razorpay webhooks (port 5006)
│   ├── reporting-service/ # Report generation (port 5007)
│   ├── websocket-service/ # Real-time updates (port 5008)
│   ├── dispute-service/  # Dispute handling (port 5009)
│   ├── apikeys-service/  # API key management (port 5010)
│   ├── shared/           # Shared utilities
│   └── docker-compose.yml
│
├── prisma/               # Database schema
├── deployment/           # Kubernetes, Cloud Run configs
├── docs/                 # Documentation
│   ├── INTEGRATION_CHECKLIST.md
│   ├── ADMIN_MANUAL.md
│   ├── QA_TESTING_PLAN.md
│   └── api/openapi.yaml
└── package.json
```

## Microservice Ports

| Service | Port | Description |
|---------|------|-------------|
| Gateway | 5000 | API Gateway |
| Auth | 5001 | Authentication |
| Payments | 5002 | Payment processing |
| Refunds | 5003 | Refund management |
| Settlements | 5004 | Settlement tracking |
| Payouts | 5005 | Vendor payouts |
| Webhooks | 5006 | Razorpay webhooks |
| Reporting | 5007 | Report generation |
| WebSocket | 5008 | Real-time updates |
| Disputes | 5009 | Dispute handling |
| API Keys | 5010 | API key management |
| Admin UI | 3002 | Frontend dashboard |

## User Roles

| Role | Access |
|------|--------|
| Super Admin | Full access to all features |
| Finance | Payments, refunds, settlements, reports |
| Operations | View payments, handle disputes |
| Viewer | Read-only access |

## Documentation

| Document | Description |
|----------|-------------|
| [Integration Checklist](docs/INTEGRATION_CHECKLIST.md) | Setup and configuration guide |
| [Admin Manual](docs/ADMIN_MANUAL.md) | Complete user guide |
| [QA Testing Plan](docs/QA_TESTING_PLAN.md) | Test cases and procedures |
| [API Documentation](docs/api/openapi.yaml) | OpenAPI/Swagger spec |
| [Security Guide](SECURITY_RBAC_AUDIT_GUIDE.md) | Security implementation |
| [Architecture](ARCHITECTURE.md) | System architecture |

## Deployment

### Docker

```bash
# Build and run all services
docker-compose -f services/docker-compose.yml up -d

# Build for production
docker-compose -f services/docker-compose.yml -f services/docker-compose.prod.yml up -d
```

### Kubernetes (GKE)

```bash
# Apply Kubernetes manifests
kubectl apply -f deployment/k8s/

# Check status
kubectl get pods -n extrahand
```

### Google Cloud Run

```bash
# Deploy using Cloud Build
gcloud builds submit --config=deployment/cloudbuild.yaml
```

## Testing

```bash
# Run all tests
npm test

# Run with coverage
npm run test:coverage

# Run E2E tests
npm run test:e2e
```

## API Examples

### Create Payment Order

```bash
curl -X POST http://localhost:5002/api/orders \
  -H "Authorization: Bearer $TOKEN" \
  -H "Idempotency-Key: order-123" \
  -H "Content-Type: application/json" \
  -d '{
    "customerId": "cust_123",
    "amountPaise": 10000,
    "currency": "INR"
  }'
```

### Issue Refund

```bash
curl -X POST http://localhost:5003/api/refunds \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "paymentId": "pay_123",
    "reason": "Customer request"
  }'
```

See [API Examples](services/API_EXAMPLES.md) for complete documentation.

## Security

This project implements enterprise-grade security:

- **JWT Authentication** with access/refresh tokens
- **Role-Based Access Control** (RBAC)
- **Rate Limiting** per endpoint type
- **IP Allowlisting** for webhooks
- **Audit Logging** for all sensitive actions
- **PII Masking** in logs
- **Webhook Signature Verification**

See [Security Guide](SECURITY_RBAC_AUDIT_GUIDE.md) for details.

## Monitoring

- **Health Checks**: `GET /health` on all services
- **Prometheus Metrics**: `GET /metrics`
- **Grafana Dashboards**: Pre-configured in `deployment/monitoring/`
- **Sentry Integration**: Error tracking and alerting

## Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open Pull Request

## License

This project is licensed under the MIT License - see [LICENSE](LICENSE) for details.

## Support

- **Documentation**: Check `/docs` directory
- **Issues**: GitHub Issues
- **Email**: support@extrahand.com
