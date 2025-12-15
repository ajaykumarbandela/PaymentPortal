# ExtraHand Admin Portal - Integration Checklist

## Table of Contents
- [Prerequisites](#prerequisites)
- [Next.js ↔ Backend Connection](#nextjs--backend-connection)
- [Required Environment Variables](#required-environment-variables)
- [End-to-End Payment Capture Flow](#end-to-end-payment-capture-flow)
- [Admin Onboarding Steps](#admin-onboarding-steps)
- [Service Integration Matrix](#service-integration-matrix)
- [Deployment Checklist](#deployment-checklist)

---

## Prerequisites

### System Requirements
- [ ] Node.js 18.x or higher
- [ ] PostgreSQL 14+ (or Neon DB for production)
- [ ] Redis 7.x (for caching, sessions, rate limiting)
- [ ] Docker & Docker Compose (for local development)

### External Services
- [ ] Razorpay account with API keys
- [ ] Cloud storage (AWS S3 or GCS) for reports
- [ ] SMTP server for email notifications
- [ ] Sentry account for error tracking (recommended)

### Development Tools
- [ ] Git
- [ ] npm or yarn
- [ ] PowerShell (Windows) or Bash (Linux/Mac)
- [ ] Postman or similar API testing tool

---

## Next.js ↔ Backend Connection

### Architecture Overview

```
┌─────────────────┐     ┌──────────────┐     ┌─────────────────┐
│   Admin UI      │────▶│   Gateway    │────▶│  Microservices  │
│  (Next.js)      │     │  (Port 5000) │     │  (5001-5010)    │
│  Port 3002      │     └──────────────┘     └─────────────────┘
└─────────────────┘             │
        │                       │
        ▼                       ▼
┌─────────────────┐     ┌──────────────┐
│   WebSocket     │     │   Redis      │
│  (Port 5008)    │     │  (Port 6379) │
└─────────────────┘     └──────────────┘
```

### Step 1: Configure API Base URL

In `admin-ui/.env.local`:
```env
# Development
NEXT_PUBLIC_API_URL=http://localhost:5000/api
NEXT_PUBLIC_WS_URL=ws://localhost:5008

# Production
NEXT_PUBLIC_API_URL=https://api.extrahand.com
NEXT_PUBLIC_WS_URL=wss://ws.extrahand.com
```

### Step 2: Create API Client

Create `admin-ui/src/lib/api-client.ts`:
```typescript
import axios from 'axios';

const apiClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor for authentication
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor for token refresh
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // Attempt token refresh
      const refreshToken = localStorage.getItem('refreshToken');
      if (refreshToken) {
        try {
          const { data } = await axios.post(
            `${process.env.NEXT_PUBLIC_API_URL}/auth/refresh`,
            { refreshToken }
          );
          localStorage.setItem('accessToken', data.accessToken);
          error.config.headers.Authorization = `Bearer ${data.accessToken}`;
          return apiClient.request(error.config);
        } catch {
          // Redirect to login
          window.location.href = '/auth/login';
        }
      }
    }
    return Promise.reject(error);
  }
);

export default apiClient;
```

### Step 3: Configure WebSocket Connection

Create `admin-ui/src/lib/websocket.ts`:
```typescript
import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;

export const connectWebSocket = (token: string): Socket => {
  if (socket?.connected) return socket;

  socket = io(process.env.NEXT_PUBLIC_WS_URL!, {
    auth: { token },
    transports: ['websocket'],
    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 1000,
  });

  socket.on('connect', () => {
    console.log('WebSocket connected');
  });

  socket.on('disconnect', (reason) => {
    console.log('WebSocket disconnected:', reason);
  });

  return socket;
};

export const getSocket = (): Socket | null => socket;

export const disconnectWebSocket = (): void => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
```

### Step 4: Configure NextAuth.js

Create `admin-ui/src/app/api/auth/[...nextauth]/route.ts`:
```typescript
import NextAuth from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';

const handler = NextAuth({
  providers: [
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(credentials),
        });

        const data = await res.json();

        if (res.ok && data.success) {
          return {
            id: data.data.user.id,
            email: data.data.user.email,
            name: data.data.user.name,
            role: data.data.user.role,
            accessToken: data.data.accessToken,
            refreshToken: data.data.refreshToken,
          };
        }
        return null;
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.role = user.role;
        token.accessToken = user.accessToken;
        token.refreshToken = user.refreshToken;
      }
      return token;
    },
    async session({ session, token }) {
      session.user.role = token.role;
      session.accessToken = token.accessToken;
      return session;
    },
  },
  pages: {
    signIn: '/auth/login',
    error: '/auth/error',
  },
  secret: process.env.NEXTAUTH_SECRET,
});

export { handler as GET, handler as POST };
```

### Step 5: Configure CORS

In each microservice, configure CORS to allow the admin UI:
```typescript
import cors from 'cors';

app.use(cors({
  origin: [
    'http://localhost:3002',           // Local development
    'https://admin.extrahand.com',     // Production
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
}));
```

---

## Required Environment Variables

### Admin UI (Next.js)

| Variable | Description | Example |
|----------|-------------|---------|
| `NEXT_PUBLIC_API_URL` | Backend API gateway URL | `http://localhost:5000/api` |
| `NEXT_PUBLIC_WS_URL` | WebSocket server URL | `ws://localhost:5008` |
| `NEXTAUTH_SECRET` | NextAuth.js secret (32+ chars) | `your-nextauth-secret` |
| `NEXTAUTH_URL` | Admin UI URL | `http://localhost:3002` |

### Backend Microservices

| Variable | Description | Required By |
|----------|-------------|-------------|
| `DATABASE_URL` | PostgreSQL connection | All services |
| `REDIS_URL` | Redis connection | All services |
| `JWT_SECRET` | JWT signing secret | Auth, All |
| `JWT_REFRESH_SECRET` | Refresh token secret | Auth |
| `RAZORPAY_KEY_ID` | Razorpay API key | Payments, Refunds |
| `RAZORPAY_KEY_SECRET` | Razorpay secret | Payments, Refunds |
| `RAZORPAY_WEBHOOK_SECRET` | Webhook signature | Webhooks |
| `ENCRYPTION_KEY` | PII encryption key | All services |

### Validation Checklist

Run this script to validate environment:
```bash
#!/bin/bash
# validate-env.sh

required_vars=(
  "DATABASE_URL"
  "REDIS_URL"
  "JWT_SECRET"
  "RAZORPAY_KEY_ID"
  "RAZORPAY_KEY_SECRET"
  "RAZORPAY_WEBHOOK_SECRET"
)

for var in "${required_vars[@]}"; do
  if [ -z "${!var}" ]; then
    echo "❌ Missing: $var"
  else
    echo "✓ Found: $var"
  fi
done
```

---

## End-to-End Payment Capture Flow

### Flow Diagram

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│   User      │    │  Frontend   │    │  Backend    │    │  Razorpay   │
└─────┬───────┘    └─────┬───────┘    └─────┬───────┘    └─────┬───────┘
      │                   │                  │                  │
      │  1. Click Pay     │                  │                  │
      │──────────────────▶│                  │                  │
      │                   │  2. Create Order │                  │
      │                   │─────────────────▶│                  │
      │                   │                  │  3. Create Order │
      │                   │                  │─────────────────▶│
      │                   │                  │  4. Order ID     │
      │                   │                  │◀─────────────────│
      │                   │  5. Order + Key  │                  │
      │                   │◀─────────────────│                  │
      │  6. Show Checkout │                  │                  │
      │◀──────────────────│                  │                  │
      │                   │                  │                  │
      │  7. Payment Made  │                  │                  │
      │──────────────────▶│                  │                  │
      │                   │  8. Verify       │                  │
      │                   │─────────────────▶│                  │
      │                   │                  │  9. Verify Sig   │
      │                   │                  │─────────────────▶│
      │                   │                  │  10. Confirmed   │
      │                   │                  │◀─────────────────│
      │                   │  11. Success     │                  │
      │                   │◀─────────────────│                  │
      │  12. Confirmation │                  │                  │
      │◀──────────────────│                  │                  │
      │                   │                  │                  │
      │                   │                  │  13. Webhook     │
      │                   │                  │◀─────────────────│
      │                   │                  │  14. Process     │
      │                   │                  │─────────────────▶│
```

### Step-by-Step Implementation

#### Step 1: Create Order (Frontend → Backend)

```typescript
// Frontend: Create order
const createOrder = async (amount: number) => {
  const response = await apiClient.post('/orders', {
    customerId: user.id,
    amountPaise: amount * 100,
    currency: 'INR',
    items: [{ name: 'Task Payment', quantity: 1, pricePaise: amount * 100 }],
    notes: { source: 'admin-portal' }
  }, {
    headers: { 'Idempotency-Key': `order-${Date.now()}-${user.id}` }
  });
  
  return response.data.data;
};
```

#### Step 2: Initialize Razorpay Checkout

```typescript
// Frontend: Open Razorpay checkout
const openCheckout = (orderData: OrderData) => {
  const options = {
    key: orderData.razorpayKeyId,
    amount: orderData.order.amountPaise,
    currency: 'INR',
    name: 'ExtraHand',
    description: 'Payment',
    order_id: orderData.razorpayOrderId,
    handler: async (response: RazorpayResponse) => {
      await capturePayment(response);
    },
    prefill: {
      email: user.email,
      contact: user.phone,
    },
    theme: { color: '#3B82F6' },
  };

  const rzp = new window.Razorpay(options);
  rzp.open();
};
```

#### Step 3: Capture Payment (Frontend → Backend)

```typescript
// Frontend: Verify and capture
const capturePayment = async (razorpayResponse: RazorpayResponse) => {
  const response = await apiClient.post('/payments/capture', {
    razorpayOrderId: razorpayResponse.razorpay_order_id,
    razorpayPaymentId: razorpayResponse.razorpay_payment_id,
    razorpaySignature: razorpayResponse.razorpay_signature,
  }, {
    headers: { 'Idempotency-Key': `capture-${razorpayResponse.razorpay_payment_id}` }
  });
  
  if (response.data.success) {
    showSuccess('Payment successful!');
    router.push('/payments');
  }
};
```

#### Step 4: Handle Webhook (Razorpay → Backend)

```typescript
// Backend: Webhook handler
app.post('/api/webhooks/razorpay', async (req, res) => {
  // 1. Verify signature
  const isValid = verifyWebhookSignature(
    req.rawBody,
    req.headers['x-razorpay-signature'],
    process.env.RAZORPAY_WEBHOOK_SECRET
  );
  
  if (!isValid) {
    return res.status(400).json({ error: 'Invalid signature' });
  }
  
  // 2. Process event
  const { event, payload } = req.body;
  
  switch (event) {
    case 'payment.captured':
      await handlePaymentCaptured(payload.payment.entity);
      break;
    case 'payment.failed':
      await handlePaymentFailed(payload.payment.entity);
      break;
    case 'refund.processed':
      await handleRefundProcessed(payload.refund.entity);
      break;
  }
  
  res.json({ status: 'ok' });
});
```

#### Step 5: Update Admin Dashboard (Real-time)

```typescript
// Frontend: Listen for updates
useEffect(() => {
  const socket = connectWebSocket(session.accessToken);
  
  socket.on('payment:captured', (payment) => {
    toast.success(`Payment received: ₹${payment.amount / 100}`);
    refreshPayments();
  });
  
  socket.on('refund:processed', (refund) => {
    toast.info(`Refund processed: ₹${refund.amount / 100}`);
    refreshRefunds();
  });
  
  return () => disconnectWebSocket();
}, []);
```

---

## Admin Onboarding Steps

### 1. Initial Setup (Day 1)

#### Clone and Install
```bash
git clone https://github.com/your-org/extrahand-admin.git
cd extrahand-admin/Adminportal

# Install all dependencies
npm install
cd admin-ui && npm install && cd ..
cd services && npm install && cd ..
```

#### Configure Environment
```bash
# Copy example environment files
cp services/.env.example services/.env
cp admin-ui/.env.example admin-ui/.env.local

# Edit and fill in your values
code services/.env
code admin-ui/.env.local
```

#### Start Development Stack
```bash
# Start all services with Docker
docker-compose -f services/docker-compose.yml up -d

# Or start manually
npm run dev
```

### 2. Create Super Admin Account

```bash
# Option 1: Via API
curl -X POST http://localhost:5001/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@company.com",
    "password": "SecurePassword123!",
    "name": "System Admin",
    "role": "super_admin"
  }'

# Option 2: Via database seed
npx prisma db seed
```

### 3. Configure Razorpay

1. **Create Test Account**
   - Go to https://dashboard.razorpay.com/signup
   - Complete KYC verification
   - Switch to Test Mode

2. **Generate API Keys**
   - Dashboard → Settings → API Keys
   - Generate Key ID and Secret
   - Add to `.env` file

3. **Configure Webhooks**
   - Dashboard → Settings → Webhooks
   - Add endpoint: `https://your-domain.com/api/webhooks/razorpay`
   - Select events: `payment.captured`, `payment.failed`, `refund.processed`
   - Copy webhook secret to `.env`

### 4. Verify Installation

Run the verification script:
```bash
npm run verify-setup
```

Expected output:
```
✓ Database connection: OK
✓ Redis connection: OK
✓ Auth service: OK (port 5001)
✓ Payments service: OK (port 5002)
✓ Refunds service: OK (port 5003)
✓ Settlements service: OK (port 5004)
✓ Webhook service: OK (port 5006)
✓ Admin UI: OK (port 3002)
✓ Razorpay API: OK
All systems operational!
```

### 5. Access Admin Portal

1. Open `http://localhost:3002`
2. Login with super admin credentials
3. Complete initial setup wizard:
   - [ ] Review default commission rates
   - [ ] Configure tax settings
   - [ ] Set up team members
   - [ ] Enable webhook events

---

## Service Integration Matrix

| Service | Port | Depends On | Consumed By |
|---------|------|------------|-------------|
| Gateway | 5000 | All services | Admin UI |
| Auth | 5001 | PostgreSQL, Redis | All services |
| Payments | 5002 | PostgreSQL, Razorpay | Gateway, Webhooks |
| Refunds | 5003 | PostgreSQL, Razorpay, Payments | Gateway, Webhooks |
| Settlements | 5004 | PostgreSQL, Razorpay | Gateway, Reports |
| Payouts | 5005 | PostgreSQL, Razorpay | Gateway |
| Webhooks | 5006 | PostgreSQL, Redis | Razorpay |
| Reporting | 5007 | PostgreSQL, Redis, S3 | Gateway |
| WebSocket | 5008 | Redis | Admin UI |
| Disputes | 5009 | PostgreSQL, Razorpay | Gateway, Webhooks |
| API Keys | 5010 | PostgreSQL, Redis | Gateway |

---

## Deployment Checklist

### Pre-Deployment

- [ ] All environment variables configured
- [ ] Database migrations applied
- [ ] SSL certificates configured
- [ ] Domain DNS configured
- [ ] Razorpay production keys obtained
- [ ] Backup strategy defined

### Security

- [ ] JWT secrets are strong (64+ characters)
- [ ] Rate limiting enabled
- [ ] IP allowlisting configured
- [ ] PII masking enabled
- [ ] Audit logging enabled
- [ ] HTTPS enforced

### Monitoring

- [ ] Health checks configured
- [ ] Sentry error tracking setup
- [ ] Log aggregation configured
- [ ] Alerts configured for:
  - [ ] High error rates
  - [ ] Payment failures
  - [ ] Service downtime
  - [ ] Security incidents

### Performance

- [ ] Redis caching enabled
- [ ] Database indexes created
- [ ] CDN configured for static assets
- [ ] Gzip compression enabled

### Post-Deployment

- [ ] Smoke tests passed
- [ ] Test payment processed
- [ ] Test refund processed
- [ ] Webhook events verified
- [ ] Admin access verified

---

## Troubleshooting

### Common Issues

#### "Cannot connect to database"
```bash
# Check PostgreSQL is running
docker ps | grep postgres

# Test connection
psql $DATABASE_URL -c "SELECT 1"
```

#### "JWT verification failed"
- Ensure `JWT_SECRET` is identical across all services
- Check token expiry time
- Verify clock sync between services

#### "Webhook signature invalid"
- Verify `RAZORPAY_WEBHOOK_SECRET` is correct
- Ensure raw body is preserved for signature verification
- Check IP allowlisting if enabled

#### "CORS errors"
- Verify origin is in allowed list
- Check credentials mode
- Verify preflight OPTIONS handling

---

## Support

- Documentation: `/docs`
- API Reference: `/docs/api/openapi.yaml`
- Issues: GitHub Issues
- Email: support@extrahand.com
