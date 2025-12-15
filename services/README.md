# Payment Admin Portal - Microservices Backend

Production-ready microservices architecture built with **Node.js + Express + TypeScript** for Razorpay payment processing.

## 🏗️ Architecture

```
services/
├── shared/               # Shared libraries and utilities
│   ├── types/           # Common types and enums
│   ├── middleware/      # Auth, error handling, validation, idempotency
│   └── utils/           # Money calculations, Razorpay utilities, logger
├── auth-service/        # Port 5001 - JWT authentication & RBAC
├── payments-service/    # Port 5002 - Orders, payments, fee calculation
├── refunds-service/     # Port 5003 - Refunds with proration logic
├── webhook-service/     # Port 5006 - Razorpay webhooks with async processing
└── docker-compose.yml   # Local development environment
```

## ✨ Features

### Cross-Cutting Concerns
- ✅ **Correlation IDs** - Request tracing across services
- ✅ **Structured Logging** - Winston with JSON output
- ✅ **Error Handling** - Centralized error middleware
- ✅ **JWT Authentication** - Role-based access control (RBAC)
- ✅ **Idempotency** - Prevent duplicate operations
- ✅ **Validation** - Zod schemas for all DTOs
- ✅ **Money Calculations** - All amounts in paise (integers)
- ✅ **Background Jobs** - BullMQ with Redis

### Auth Service (5001)
- Register admin users with hashed passwords (bcrypt)
- Login with JWT token generation
- Role-based authorization (super_admin, finance, operations)
- Permission management (grant/revoke)
- User management (list, update, deactivate)

### Payments Service (5002)
- Create Razorpay orders
- Capture payments with signature verification
- Calculate Razorpay fees (2% + 18% GST)
- Calculate GST breakdown (CGST/SGST/IGST)
- List payments with filters and pagination
- Payment statistics and aggregations

### Refunds Service (5003)
- Create refund requests (pending approval)
- Approve refunds with Razorpay integration
- Reject refunds with reason
- **Prorate fee refunds** based on refund amount
- Handle full and partial refunds
- Update payment status (refunded/partial_refund)

### Webhook Service (5006)
- Receive Razorpay webhooks with signature verification
- **Respond within 200ms** (quick acknowledgment)
- Async processing with BullMQ workers
- Handle payment.captured, payment.failed, refund.processed, etc.
- Retry failed webhooks automatically
- Duplicate detection with eventId

## 🚀 Quick Start

### Prerequisites
- Node.js 20+
- Docker & Docker Compose
- Razorpay account (test mode)

### 1. Clone and Setup

```bash
cd adminportal/services
cp .env.example .env
```

### 2. Configure Environment

Edit `.env` with your Razorpay credentials:
```env
RAZORPAY_KEY_ID=rzp_test_xxxxx
RAZORPAY_KEY_SECRET=xxxxx
RAZORPAY_WEBHOOK_SECRET=whsec_xxxxx
JWT_SECRET=your-secure-jwt-secret
```

### 3. Start Services with Docker

```bash
docker-compose up -d
```

This starts:
- PostgreSQL (5432)
- Redis (6379)
- Auth Service (5001)
- Payments Service (5002)
- Refunds Service (5003)
- Webhook Service (5006)
- Webhook Worker (background)

### 4. Run Database Migrations

```bash
# From adminportal directory
cd ../
npx prisma migrate dev
npx prisma generate
```

### 5. Health Checks

```bash
curl http://localhost:5001/health  # Auth
curl http://localhost:5002/health  # Payments
curl http://localhost:5003/health  # Refunds
curl http://localhost:5006/health  # Webhooks
```

## 📚 API Documentation

### Auth Service (5001)

#### Register User
```bash
POST /api/auth/register
Content-Type: application/json

{
  "email": "admin@extrahand.com",
  "password": "SecurePass123",
  "name": "Admin User",
  "role": "super_admin"
}
```

#### Login
```bash
POST /api/auth/login
Content-Type: application/json

{
  "email": "admin@extrahand.com",
  "password": "SecurePass123"
}

Response:
{
  "success": true,
  "data": {
    "user": { ... },
    "accessToken": "eyJhbGc...",
    "refreshToken": "eyJhbGc..."
  }
}
```

#### Get Current User
```bash
GET /api/auth/me
Authorization: Bearer <token>
```

### Payments Service (5002)

#### Create Order
```bash
POST /api/orders
Authorization: Bearer <token>
Idempotency-Key: unique-key-123
Content-Type: application/json

{
  "customerId": "cust_123",
  "amountPaise": 10000,
  "currency": "INR",
  "items": [
    {
      "name": "Product 1",
      "quantity": 1,
      "pricePaise": 10000
    }
  ]
}

Response:
{
  "success": true,
  "data": {
    "order": { ... },
    "razorpayOrderId": "order_xxx",
    "razorpayKeyId": "rzp_test_xxx"
  }
}
```

#### Capture Payment
```bash
POST /api/payments/capture
Authorization: Bearer <token>
Idempotency-Key: unique-key-456
Content-Type: application/json

{
  "razorpayOrderId": "order_xxx",
  "razorpayPaymentId": "pay_xxx",
  "razorpaySignature": "signature_xxx"
}
```

#### List Payments
```bash
GET /api/payments?page=1&limit=20&status=captured&method=upi
Authorization: Bearer <token>
```

#### Get Payment Stats
```bash
GET /api/payments/stats?fromDate=2024-01-01&toDate=2024-12-31
Authorization: Bearer <token>
```

### Refunds Service (5003)

#### Create Refund
```bash
POST /api/refunds
Authorization: Bearer <token>
Content-Type: application/json

{
  "paymentId": "payment_id_here",
  "amountPaise": 5000,
  "reason": "Customer requested"
}
```

#### Approve Refund
```bash
POST /api/refunds/:id/approve
Authorization: Bearer <token>
Content-Type: application/json

{
  "approvalNotes": "Approved after verification"
}
```

#### Reject Refund
```bash
POST /api/refunds/:id/reject
Authorization: Bearer <token>
Content-Type: application/json

{
  "rejectionReason": "Insufficient proof"
}
```

### Webhook Service (5006)

#### Razorpay Webhook Endpoint
```bash
POST /api/webhooks/razorpay
X-Razorpay-Signature: signature_from_razorpay
Content-Type: application/json

{
  "event": "payment.captured",
  "payload": { ... }
}
```

**Note:** Configure this URL in Razorpay Dashboard: `https://your-domain.com/api/webhooks/razorpay`

## 💰 Money Calculation Examples

All monetary values are stored as **integers in paise** (smallest currency unit).

### Fee Calculation
```typescript
import { MoneyUtils } from '@extrahand/shared';

const amountPaise = 10000; // ₹100.00
const fee = MoneyUtils.calculateRazorpayFee(amountPaise);

// Result:
{
  razorpayFeePaise: 200,    // ₹2.00 (2%)
  gstPaise: 36,              // ₹0.36 (18% of fee)
  totalFeePaise: 236         // ₹2.36
}
```

### Refund Proration
```typescript
const originalAmountPaise = 10000;
const refundAmountPaise = 5000;
const originalFeePaise = 236;

const proratedFee = MoneyUtils.prorateRefundFee(
  originalAmountPaise,
  refundAmountPaise,
  originalFeePaise
);

// Result: 118 paise (50% of original fee)
```

### GST Breakdown
```typescript
const feePaise = 200;
const gstRate = 0.18;
const isInterState = false;

const gst = MoneyUtils.calculateGstBreakdown(feePaise, gstRate, isInterState);

// Result:
{
  cgstPaise: 18,    // Central GST
  sgstPaise: 18,    // State GST
  igstPaise: 0,     // Inter-state GST
  totalGstPaise: 36
}
```

## 🔐 Security Features

1. **JWT Authentication**
   - Access tokens expire in 7 days
   - Refresh tokens expire in 30 days
   - Role claims embedded in JWT

2. **Webhook Signature Verification**
   - HMAC SHA256 validation
   - Timing-safe comparison to prevent attacks

3. **Idempotency**
   - Prevents duplicate operations
   - 24-hour TTL on idempotency keys
   - Cached responses for duplicate requests

4. **Input Validation**
   - Zod schemas for all DTOs
   - Type-safe validation at runtime

5. **Password Security**
   - Bcrypt with 12 salt rounds
   - Passwords never logged or exposed

## 📊 Monitoring & Logging

### Structured Logging
```json
{
  "timestamp": "2024-12-12T10:30:00.000Z",
  "level": "info",
  "service": "payments-service",
  "message": "Payment captured",
  "correlationId": "uuid-here",
  "paymentId": "pay_xxx",
  "amountPaise": 10000
}
```

### Correlation IDs
Every request gets a unique correlation ID for tracing across services.

```bash
curl -H "X-Correlation-ID: my-request-123" http://localhost:5002/api/payments
```

## 🧪 Testing

### Unit Tests
```bash
cd services/shared
npm test

cd ../payments-service
npm test
```

### Integration Tests
```bash
# Start test environment
docker-compose -f docker-compose.test.yml up -d

# Run tests
npm run test:integration
```

## 🚢 Production Deployment

### Environment Variables (Production)

```env
NODE_ENV=production
DATABASE_URL=postgresql://user:pass@neon-db-url/db
REDIS_HOST=your-redis-cluster.com
RAZORPAY_KEY_ID=rzp_live_xxx
RAZORPAY_KEY_SECRET=live_secret
JWT_SECRET=production-secret-256-bits
LOG_LEVEL=info
```

### Build Production Images

```bash
# Build all services
docker-compose build

# Push to registry
docker tag auth-service:latest your-registry.com/auth-service:v1.0.0
docker push your-registry.com/auth-service:v1.0.0
```

### Production Checklist

- [ ] Use Neon DB (cloud PostgreSQL)
- [ ] Use Redis cluster (AWS ElastiCache, Azure Redis, etc.)
- [ ] Set strong JWT secrets (256-bit)
- [ ] Enable HTTPS only
- [ ] Configure CORS properly
- [ ] Set up monitoring (Prometheus + Grafana)
- [ ] Enable log aggregation (ELK, DataDog, CloudWatch)
- [ ] Set up alerts for failed webhooks
- [ ] Configure rate limiting
- [ ] Set up backup and disaster recovery
- [ ] Use secrets manager (AWS Secrets Manager, Vault)

## 🔧 Development

### Run Service Locally (without Docker)

```bash
cd services/auth-service
npm install
npm run dev
```

### Watch Mode
All services support hot-reload with nodemon:
```bash
npm run dev
```

### Debugging
Add breakpoints and run:
```bash
node --inspect -r ts-node/register src/server.ts
```

## 📝 Project Structure

```
services/
├── shared/
│   ├── src/
│   │   ├── types/              # TypeScript types and enums
│   │   ├── middleware/         # Express middleware
│   │   │   ├── error-handler.ts
│   │   │   ├── auth.ts
│   │   │   ├── idempotency.ts
│   │   │   └── validation.ts
│   │   └── utils/              # Utilities
│   │       ├── logger.ts
│   │       ├── money.ts
│   │       └── razorpay.ts
│   ├── package.json
│   └── tsconfig.json
│
├── auth-service/
│   ├── src/
│   │   ├── controllers/        # Request handlers
│   │   ├── services/           # Business logic
│   │   ├── routes/             # Express routes
│   │   ├── dtos/               # Data transfer objects
│   │   └── server.ts           # Entry point
│   ├── Dockerfile
│   ├── package.json
│   └── .env.example
│
├── payments-service/
│   ├── src/
│   │   ├── controllers/
│   │   ├── services/
│   │   ├── routes/
│   │   ├── dtos/
│   │   ├── gateways/          # Razorpay gateway adapter
│   │   └── server.ts
│   └── ...
│
├── refunds-service/
│   └── ...
│
├── webhook-service/
│   ├── src/
│   │   ├── worker.ts          # BullMQ worker
│   │   └── ...
│   └── ...
│
├── docker-compose.yml
└── .env.example
```

## 🤝 Contributing

1. Follow TypeScript strict mode
2. All money calculations in paise (integers)
3. Use Zod for validation
4. Write unit tests for business logic
5. Add correlation IDs to logs
6. Document API endpoints

## 📄 License

MIT License - ExtraHand Payment Admin Portal

## 🆘 Support

For issues or questions:
- Check logs: `docker-compose logs -f <service-name>`
- Health checks: `curl http://localhost:<port>/health`
- Contact: dev@extrahand.com
