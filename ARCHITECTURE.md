# ExtraHand Payment Admin Portal - Enterprise Architecture

## 1. High-Level Architecture Overview

```mermaid
graph TB
    subgraph "Client Layer"
        WEB[Admin Web Portal<br/>Next.js + React]
        MOB[Mobile Admin<br/>Future]
    end

    subgraph "API Gateway Layer"
        KONG[Kong API Gateway<br/>Rate Limiting, Auth]
    end

    subgraph "Microservices Layer"
        AUTH[Auth Service<br/>JWT + RBAC]
        PAY[Payments Service<br/>Order Creation]
        REF[Refunds Service<br/>Refund Processing]
        SET[Settlements Service<br/>Payout Management]
        REP[Reporting Service<br/>Analytics + BI]
        HOOK[Webhook Service<br/>Razorpay Events]
        NOTIF[Notification Service<br/>Email/SMS]
        AUDIT[Audit Service<br/>Activity Logs]
    end

    subgraph "Data Layer"
        NEON[(Neon PostgreSQL<br/>Primary DB)]
        REDIS[(Redis<br/>Cache + Queue)]
        S3[S3/GCS<br/>Document Storage]
    end

    subgraph "External Services"
        RZP[Razorpay API]
        MAIL[SendGrid/SES]
        SMS[Twilio]
    end

    subgraph "Infrastructure"
        BULL[BullMQ Workers<br/>Background Jobs]
        PROM[Prometheus<br/>Metrics]
        GRAF[Grafana<br/>Dashboards]
        SENTRY[Sentry<br/>Error Tracking]
    end

    WEB --> KONG
    MOB --> KONG
    KONG --> AUTH
    KONG --> PAY
    KONG --> REF
    KONG --> SET
    KONG --> REP
    KONG --> AUDIT
    
    PAY --> NEON
    REF --> NEON
    SET --> NEON
    REP --> NEON
    AUTH --> NEON
    AUDIT --> NEON
    
    PAY --> REDIS
    REF --> REDIS
    SET --> REDIS
    REP --> REDIS
    
    HOOK --> REDIS
    BULL --> REDIS
    
    PAY --> RZP
    REF --> RZP
    HOOK --> RZP
    
    PAY --> S3
    REF --> S3
    SET --> S3
    
    NOTIF --> MAIL
    NOTIF --> SMS
    
    PAY --> PROM
    REF --> PROM
    SET --> PROM
    REP --> PROM
    
    PROM --> GRAF
    PAY --> SENTRY
    REF --> SENTRY
```

## 2. Microservices Architecture

### 2.1 Auth Service (Port: 5001)
**Responsibilities:**
- User authentication (JWT token generation)
- Role-based access control (RBAC)
- Permission management (super_admin, finance, operations)
- Session management
- Password reset flows
- OAuth integration (Google/Microsoft - optional)
- API key management for service-to-service auth

**Database Schema:**
```sql
- users (id, email, password_hash, role, status)
- roles (id, name, permissions)
- sessions (id, user_id, token, expires_at)
- api_keys (id, service_name, key_hash, permissions)
```

**APIs:**
- POST /auth/login
- POST /auth/refresh
- POST /auth/logout
- GET /auth/verify
- POST /auth/reset-password

---

### 2.2 Payments Service (Port: 5002)
**Responsibilities:**
- Razorpay order creation
- Payment capture and verification
- Payment status tracking
- Transaction ledger management
- Idempotent payment processing
- Retry logic for failed captures
- Payment method management

**Database Schema:**
```sql
- payment_orders (id, order_id, amount_paise, currency, status, user_id, metadata)
- payment_transactions (id, payment_id, razorpay_payment_id, status, captured_at)
- payment_ledger (id, transaction_id, debit_paise, credit_paise, balance_paise)
- payment_retries (id, payment_id, attempt_number, status, error)
```

**APIs:**
- POST /payments/create-order (idempotent)
- POST /payments/capture
- POST /payments/verify
- GET /payments/:id
- GET /payments/orders
- GET /payments/transactions

**Redis Cache:**
- Key: `payment:order:{orderId}` TTL: 1 hour
- Key: `payment:status:{paymentId}` TTL: 15 minutes
- Key: `payment:user:{userId}:recent` TTL: 5 minutes

---

### 2.3 Refunds Service (Port: 5003)
**Responsibilities:**
- Refund initiation and processing
- Partial and full refund support
- Refund status tracking
- Razorpay refund API integration
- Refund approval workflow (multi-level)
- Refund reconciliation
- Chargeback handling

**Database Schema:**
```sql
- refunds (id, payment_id, amount_paise, reason, status, initiated_by, approved_by)
- refund_approvals (id, refund_id, approver_id, status, level, approved_at)
- chargebacks (id, payment_id, amount_paise, reason, status, dispute_date)
```

**APIs:**
- POST /refunds/initiate
- POST /refunds/:id/approve
- POST /refunds/:id/reject
- GET /refunds/:id
- GET /refunds/pending-approval
- POST /refunds/batch

**Redis Cache:**
- Key: `refund:{refundId}` TTL: 30 minutes
- Key: `refund:pending:finance` TTL: 5 minutes

---

### 2.4 Settlements Service (Port: 5004)
**Responsibilities:**
- Payout/settlement tracking
- Razorpay settlement reconciliation
- Settlement reports generation
- Bank transfer tracking
- Settlement disputes
- Fee calculation and tracking
- Vendor/partner payouts

**Database Schema:**
```sql
- settlements (id, settlement_id, amount_paise, fee_paise, net_paise, date, status)
- settlement_items (id, settlement_id, payment_id, amount_paise)
- payouts (id, vendor_id, amount_paise, status, initiated_at, completed_at)
- settlement_fees (id, settlement_id, razorpay_fee, gst, net_fee)
```

**APIs:**
- GET /settlements
- GET /settlements/:id
- POST /settlements/reconcile
- GET /settlements/report
- POST /payouts/initiate
- GET /payouts/:id

**Redis Cache:**
- Key: `settlement:{settlementId}` TTL: 2 hours
- Key: `settlement:daily:{date}` TTL: 24 hours

---

### 2.5 Reporting Service (Port: 5005)
**Responsibilities:**
- Real-time analytics and dashboards
- Custom report generation
- Data aggregation and caching
- KPI calculations (GMV, success rate, refund rate)
- Trend analysis
- Export to CSV/PDF/Excel
- Scheduled report delivery

**Database Schema:**
```sql
- reports (id, type, parameters, generated_by, created_at, file_url)
- report_schedules (id, type, frequency, recipients, last_run)
- kpi_cache (id, metric_name, value, date, aggregation_level)
```

**APIs:**
- GET /reports/dashboard
- POST /reports/generate
- GET /reports/download/:id
- GET /reports/kpi/:metric
- POST /reports/schedule

**Redis Cache:**
- Key: `report:dashboard:{userId}:{date}` TTL: 10 minutes
- Key: `report:kpi:{metric}:{date}` TTL: 1 hour
- Key: `report:revenue:daily:{date}` TTL: 6 hours

---

### 2.6 Webhook Service (Port: 5006)
**Responsibilities:**
- Receive Razorpay webhooks
- Webhook signature verification
- Event routing to appropriate services
- Retry failed webhook processing
- Webhook event logging
- Duplicate event detection (idempotency)

**Database Schema:**
```sql
- webhook_events (id, event_type, payload, signature, status, received_at)
- webhook_processing (id, event_id, service, status, attempts, processed_at)
```

**APIs:**
- POST /webhooks/razorpay (public endpoint)
- GET /webhooks/events
- POST /webhooks/retry/:id

**Redis Queue:**
- Queue: `webhook:payment.captured`
- Queue: `webhook:payment.failed`
- Queue: `webhook:refund.processed`
- Queue: `webhook:settlement.processed`

---

### 2.7 Notification Service (Port: 5007)
**Responsibilities:**
- Email notifications (SendGrid/SES)
- SMS notifications (Twilio)
- In-app notifications
- Notification templating
- Delivery status tracking
- Rate limiting per channel

**Database Schema:**
```sql
- notifications (id, user_id, type, channel, template, status, sent_at)
- notification_templates (id, name, channel, subject, body)
- notification_preferences (id, user_id, channel, enabled)
```

**APIs:**
- POST /notifications/send
- POST /notifications/bulk
- GET /notifications/:userId
- PUT /notifications/preferences

**Redis Queue:**
- Queue: `notification:email`
- Queue: `notification:sms`
- Queue: `notification:push`

---

### 2.8 Audit Service (Port: 5008)
**Responsibilities:**
- Activity logging (who did what when)
- Compliance audit trails
- Data access logging
- Admin action tracking
- Security event logging
- GDPR compliance logs

**Database Schema:**
```sql
- audit_logs (id, user_id, action, resource, changes, ip, timestamp)
- security_events (id, event_type, user_id, ip, details, severity)
- data_access_logs (id, user_id, table, record_id, action, timestamp)
```

**APIs:**
- POST /audit/log
- GET /audit/logs
- GET /audit/user/:userId
- GET /audit/security-events

**Redis Cache:**
- Key: `audit:user:{userId}:recent` TTL: 15 minutes

---

## 3. End-to-End Event Flows

### 3.1 Order → Payment Capture Flow

```mermaid
sequenceDiagram
    participant Admin as Admin Portal
    participant API as API Gateway
    participant Auth as Auth Service
    participant Pay as Payments Service
    participant RZP as Razorpay
    participant Redis as Redis
    participant DB as Neon DB
    participant Audit as Audit Service

    Admin->>API: POST /payments/create-order
    API->>Auth: Verify JWT + permissions
    Auth-->>API: Authorized (finance role)
    
    API->>Pay: Create payment order
    Pay->>Redis: Check idempotency key
    Redis-->>Pay: Key not found
    
    Pay->>RZP: Create Razorpay order
    RZP-->>Pay: Order created (order_id)
    
    Pay->>DB: INSERT payment_order
    Pay->>Redis: SET order:{orderId} (TTL: 1h)
    Pay->>Audit: Log order creation
    
    Pay-->>Admin: Order created response
    
    Note over Admin,RZP: User completes payment on frontend
    
    RZP->>Pay: Payment captured callback
    Pay->>DB: UPDATE payment_transaction
    Pay->>Redis: UPDATE payment:status
    Pay->>Audit: Log payment capture
    
    Pay-->>RZP: 200 OK
```

**Idempotency Strategy:**
- Use `Idempotency-Key` header (UUID)
- Store in Redis: `idempotency:{key}` with result, TTL: 24 hours
- Return cached result if key exists

**Retry Logic:**
- Max 3 retries with exponential backoff (1s, 2s, 4s)
- Store retry attempts in `payment_retries` table
- Alert after 3 failed attempts

---

### 3.2 Settlement Flow

```mermaid
sequenceDiagram
    participant RZP as Razorpay
    participant Hook as Webhook Service
    participant Bull as BullMQ Worker
    participant Set as Settlements Service
    participant DB as Neon DB
    participant Rep as Reporting Service

    RZP->>Hook: settlement.processed webhook
    Hook->>Hook: Verify signature
    Hook->>Bull: Queue settlement job
    Hook-->>RZP: 200 OK
    
    Bull->>Set: Process settlement
    Set->>RZP: Fetch settlement details
    RZP-->>Set: Settlement data
    
    Set->>DB: INSERT settlement + items
    Set->>DB: UPDATE payment_transactions
    Set->>Set: Calculate fees
    Set->>DB: INSERT settlement_fees
    
    Set->>Rep: Update KPI cache
    Set->>Bull: Queue reconciliation job
    
    Bull->>Set: Reconcile settlement
    Set->>DB: Match payments with settlement
    Set->>Set: Identify discrepancies
    Set->>DB: Log reconciliation report
```

---

### 3.3 Refund Flow

```mermaid
sequenceDiagram
    participant Admin as Admin Portal
    participant API as API Gateway
    participant Ref as Refunds Service
    participant Pay as Payments Service
    participant RZP as Razorpay
    participant Bull as BullMQ
    participant Notif as Notification Service
    participant DB as Neon DB

    Admin->>API: POST /refunds/initiate
    API->>Ref: Create refund request
    
    Ref->>DB: INSERT refund (status: pending_approval)
    Ref->>Notif: Notify approver
    Ref-->>Admin: Refund created (pending)
    
    Note over Admin: Finance manager approves
    
    Admin->>API: POST /refunds/:id/approve
    API->>Ref: Approve refund
    
    Ref->>DB: UPDATE refund (status: approved)
    Ref->>Bull: Queue refund processing
    
    Bull->>Ref: Process refund
    Ref->>Pay: Verify payment exists & refundable
    Pay-->>Ref: Payment valid
    
    Ref->>RZP: Create refund
    RZP-->>Ref: Refund initiated
    
    Ref->>DB: UPDATE refund (status: processing)
    Ref->>Notif: Notify admin + user
    
    Note over RZP: Razorpay processes refund
    
    RZP->>Hook: refund.processed webhook
    Hook->>Ref: Update refund status
    Ref->>DB: UPDATE refund (status: completed)
    Ref->>Pay: Update payment ledger
    Ref->>Notif: Notify completion
```

**Retry Strategy:**
- Failed refunds: 5 retries over 24 hours
- Exponential backoff: 5m, 15m, 1h, 4h, 12h
- Manual intervention after 5 failures

---

### 3.4 Dispute Flow

```mermaid
sequenceDiagram
    participant RZP as Razorpay
    participant Hook as Webhook Service
    participant Ref as Refunds Service
    participant Notif as Notification Service
    participant Admin as Admin Portal
    participant S3 as S3/GCS Storage
    participant DB as Neon DB

    RZP->>Hook: dispute.created webhook
    Hook->>Ref: Create dispute record
    Ref->>DB: INSERT chargeback
    Ref->>Notif: Alert finance team (HIGH PRIORITY)
    
    Admin->>Ref: Upload evidence documents
    Ref->>S3: Store documents
    S3-->>Ref: Document URLs
    Ref->>DB: UPDATE chargeback (evidence_urls)
    
    Admin->>Ref: Submit dispute response
    Ref->>RZP: Submit evidence
    RZP-->>Ref: Evidence submitted
    
    Note over RZP: Bank reviews dispute
    
    RZP->>Hook: dispute.won/lost webhook
    Hook->>Ref: Update dispute status
    Ref->>DB: UPDATE chargeback (status)
    Ref->>Notif: Notify outcome
```

---

## 4. Infrastructure Services

### 4.1 Redis Configuration

**Purpose:**
- Caching hot queries
- Session storage
- BullMQ job queues
- Rate limiting
- Distributed locks

**Redis Instances:**
1. **Cache Cluster** (read replicas)
   - Max memory: 4GB
   - Eviction policy: allkeys-lru
   - Persistence: RDB snapshots

2. **Queue Cluster** (persistent)
   - Max memory: 2GB
   - Persistence: AOF (every second)
   - Dedicated for BullMQ

**Caching Strategy:**
```javascript
// Hot data (frequently accessed)
payment:order:{orderId}          TTL: 1 hour
payment:user:{userId}:recent     TTL: 5 minutes
settlement:{settlementId}        TTL: 2 hours

// Dashboard data
report:dashboard:{userId}:{date} TTL: 10 minutes
report:kpi:{metric}:{date}       TTL: 1 hour

// Session data
session:{sessionId}              TTL: 24 hours

// Rate limiting
ratelimit:{userId}:{endpoint}    TTL: 1 minute
```

---

### 4.2 Neon PostgreSQL

**Configuration:**
- Instance type: Neon Scale (auto-scaling)
- Max connections: 100 per service
- Connection pooling: PgBouncer (built-in)
- Backups: Automated daily + point-in-time recovery

**Database Schema Organization:**
```sql
-- Service-specific schemas
payments_service.*
refunds_service.*
settlements_service.*
reporting_service.*
auth_service.*
audit_service.*

-- Shared schema
shared.users
shared.roles
```

**Indexes Strategy:**
```sql
-- Payment indexes
CREATE INDEX idx_payments_user_id ON payment_transactions(user_id);
CREATE INDEX idx_payments_status ON payment_transactions(status);
CREATE INDEX idx_payments_created_at ON payment_transactions(created_at DESC);

-- Refund indexes
CREATE INDEX idx_refunds_status ON refunds(status);
CREATE INDEX idx_refunds_payment_id ON refunds(payment_id);

-- Settlement indexes
CREATE INDEX idx_settlements_date ON settlements(date);
```

---

### 4.3 S3/GCS Storage

**Buckets:**
```
extrahand-receipts/           # Payment receipts
extrahand-invoices/           # Generated invoices
extrahand-refund-docs/        # Refund supporting documents
extrahand-dispute-evidence/   # Chargeback evidence
extrahand-reports/            # Generated reports (CSV/PDF)
extrahand-backups/            # Database backups
```

**Security:**
- Server-side encryption (AES-256)
- Signed URLs for downloads (TTL: 15 minutes)
- IAM roles for service access
- Versioning enabled

---

### 4.4 Monitoring & Observability

**Prometheus Metrics:**
```
# Business metrics
payment_success_rate
payment_amount_total
refund_count_total
settlement_amount_daily

# Technical metrics
http_request_duration_seconds
http_requests_total
db_query_duration_seconds
redis_hit_rate

# Queue metrics
bullmq_jobs_completed_total
bullmq_jobs_failed_total
bullmq_queue_size
```

**Grafana Dashboards:**
1. Business KPIs Dashboard
2. System Health Dashboard
3. API Performance Dashboard
4. Database Performance Dashboard
5. Queue Monitoring Dashboard

**Sentry Error Tracking:**
- All exceptions logged
- Performance monitoring enabled
- Release tracking
- User context attached

**Logging Stack:**
- Structured JSON logs
- Google Cloud Logging
- Log levels: ERROR, WARN, INFO, DEBUG
- Retention: 30 days

---

### 4.5 Secrets Management

**Google Secret Manager:**
```
/extrahand/prod/database-url
/extrahand/prod/redis-url
/extrahand/prod/razorpay-key-id
/extrahand/prod/razorpay-key-secret
/extrahand/prod/jwt-secret
/extrahand/prod/s3-access-key
/extrahand/prod/s3-secret-key
/extrahand/prod/sendgrid-api-key
```

**Rotation Policy:**
- Database passwords: 90 days
- API keys: 180 days
- JWT secrets: 365 days

---

## 5. Scaling Strategy

### 5.1 Service-Level Scaling

| Service | Type | Min Pods | Max Pods | CPU Target | Memory | Strategy |
|---------|------|----------|----------|------------|---------|----------|
| Auth | Stateless | 2 | 10 | 70% | 512MB | Horizontal |
| Payments | Stateless | 3 | 20 | 70% | 1GB | Horizontal |
| Refunds | Stateless | 2 | 10 | 70% | 512MB | Horizontal |
| Settlements | Stateless | 2 | 8 | 70% | 512MB | Horizontal |
| Reporting | Stateful | 2 | 6 | 80% | 2GB | Vertical |
| Webhook | Stateless | 3 | 15 | 70% | 512MB | Horizontal |
| Notification | Stateless | 2 | 10 | 70% | 512MB | Horizontal |
| Audit | Stateless | 2 | 5 | 70% | 512MB | Horizontal |

**Throughput Targets:**
- 10k transactions/day: Default configuration
- 100k transactions/day: Max scaling (requires cluster upgrade)

**Auto-scaling Triggers:**
- CPU utilization > 70%
- Memory utilization > 80%
- Request latency > 500ms (p95)
- Queue depth > 1000 jobs

---

### 5.2 Database Scaling

**Read Replicas:**
- Reporting Service: 2 read replicas
- All other services: 1 read replica

**Connection Pooling:**
```javascript
// PgBouncer configuration
max_client_conn = 1000
default_pool_size = 25
reserve_pool_size = 5
```

**Partitioning Strategy:**
```sql
-- Partition payment_transactions by month
CREATE TABLE payment_transactions_2025_01 
  PARTITION OF payment_transactions
  FOR VALUES FROM ('2025-01-01') TO ('2025-02-01');
```

---

### 5.3 Redis Scaling

**Cluster Configuration:**
- 3 master nodes
- 3 replica nodes (1 per master)
- Sentinel for automatic failover

**Memory Allocation:**
```
Cache Cluster: 4GB
Queue Cluster: 2GB
Session Store: 1GB
```

---

### 5.4 Queue Processing

**BullMQ Workers:**
```javascript
// Worker configuration
const worker = new Worker('webhook-processing', async (job) => {
  // Process job
}, {
  concurrency: 10,           // Process 10 jobs simultaneously
  limiter: {
    max: 100,               // Max 100 jobs per duration
    duration: 1000          // 1 second
  }
});
```

**Queue Priorities:**
- Critical: Payment captures, refunds
- High: Webhooks, notifications
- Medium: Reporting, analytics
- Low: Cleanup, maintenance

---

## 6. Folder Structure

### 6.1 Frontend (Admin Portal)

```
adminportal/
├── app/                          # Next.js App Router
│   ├── (auth)/                   # Auth layout group
│   │   ├── login/
│   │   │   └── page.tsx
│   │   └── layout.tsx
│   ├── (dashboard)/              # Dashboard layout group
│   │   ├── dashboard/
│   │   │   └── page.tsx
│   │   ├── payments/
│   │   │   ├── page.tsx
│   │   │   └── [id]/
│   │   │       └── page.tsx
│   │   ├── refunds/
│   │   │   ├── page.tsx
│   │   │   └── [id]/
│   │   │       └── page.tsx
│   │   ├── settlements/
│   │   │   └── page.tsx
│   │   ├── reports/
│   │   │   └── page.tsx
│   │   ├── users/
│   │   │   └── page.tsx
│   │   └── layout.tsx
│   ├── api/                      # API routes (proxy to backend)
│   │   ├── auth/
│   │   ├── payments/
│   │   └── reports/
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── ui/                       # Shadcn/UI components
│   │   ├── button.tsx
│   │   ├── table.tsx
│   │   ├── card.tsx
│   │   └── ...
│   ├── layouts/
│   │   ├── DashboardLayout.tsx
│   │   ├── Sidebar.tsx
│   │   └── Header.tsx
│   ├── payments/
│   │   ├── PaymentsList.tsx
│   │   ├── PaymentDetails.tsx
│   │   └── PaymentFilters.tsx
│   ├── refunds/
│   │   ├── RefundsList.tsx
│   │   └── RefundApproval.tsx
│   └── charts/
│       ├── RevenueChart.tsx
│       └── TransactionTrends.tsx
├── lib/
│   ├── api.ts                    # API client
│   ├── auth.ts                   # Auth utilities
│   ├── utils.ts                  # Helper functions
│   └── constants.ts
├── hooks/
│   ├── useAuth.ts
│   ├── usePayments.ts
│   └── useRefunds.ts
├── types/
│   ├── payment.ts
│   ├── refund.ts
│   └── user.ts
├── public/
│   └── assets/
├── .env.local
├── next.config.js
├── tailwind.config.js
├── tsconfig.json
└── package.json
```

---

### 6.2 Backend Microservices Structure

**Template for each service:**

```
services/
├── auth-service/
│   ├── src/
│   │   ├── config/
│   │   │   ├── database.ts
│   │   │   ├── redis.ts
│   │   │   └── index.ts
│   │   ├── controllers/
│   │   │   ├── auth.controller.ts
│   │   │   └── user.controller.ts
│   │   ├── middleware/
│   │   │   ├── auth.middleware.ts
│   │   │   ├── rbac.middleware.ts
│   │   │   └── validation.middleware.ts
│   │   ├── models/
│   │   │   ├── user.model.ts
│   │   │   └── session.model.ts
│   │   ├── routes/
│   │   │   ├── auth.routes.ts
│   │   │   └── index.ts
│   │   ├── services/
│   │   │   ├── auth.service.ts
│   │   │   ├── jwt.service.ts
│   │   │   └── rbac.service.ts
│   │   ├── utils/
│   │   │   ├── logger.ts
│   │   │   ├── errors.ts
│   │   │   └── validators.ts
│   │   ├── types/
│   │   │   └── index.ts
│   │   ├── tests/
│   │   │   ├── unit/
│   │   │   └── integration/
│   │   ├── app.ts
│   │   └── server.ts
│   ├── .env.example
│   ├── .dockerignore
│   ├── Dockerfile
│   ├── package.json
│   ├── tsconfig.json
│   └── README.md
│
├── payments-service/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   │   ├── payment.service.ts
│   │   │   ├── razorpay.service.ts
│   │   │   └── ledger.service.ts
│   │   ├── workers/               # BullMQ workers
│   │   │   └── payment-capture.worker.ts
│   │   ├── utils/
│   │   ├── types/
│   │   ├── app.ts
│   │   └── server.ts
│   └── ...
│
├── refunds-service/
│   └── ...
│
├── settlements-service/
│   └── ...
│
├── reporting-service/
│   └── ...
│
├── webhook-service/
│   └── ...
│
├── notification-service/
│   └── ...
│
└── audit-service/
    └── ...
```

---

### 6.3 Shared Libraries

```
libs/
├── common/
│   ├── src/
│   │   ├── middleware/
│   │   │   ├── error-handler.ts
│   │   │   ├── request-logger.ts
│   │   │   └── rate-limiter.ts
│   │   ├── utils/
│   │   │   ├── logger.ts
│   │   │   ├── metrics.ts
│   │   │   └── crypto.ts
│   │   ├── types/
│   │   └── index.ts
│   ├── package.json
│   └── tsconfig.json
│
├── database/
│   ├── migrations/
│   ├── seeds/
│   └── schema.sql
│
└── proto/                        # gRPC definitions (optional)
    └── payment.proto
```

---

### 6.4 Infrastructure

```
infrastructure/
├── kubernetes/
│   ├── base/
│   │   ├── namespace.yaml
│   │   ├── configmap.yaml
│   │   └── secrets.yaml
│   ├── services/
│   │   ├── auth-service/
│   │   │   ├── deployment.yaml
│   │   │   ├── service.yaml
│   │   │   └── hpa.yaml
│   │   ├── payments-service/
│   │   └── ...
│   ├── ingress/
│   │   └── ingress.yaml
│   └── monitoring/
│       ├── prometheus.yaml
│       └── grafana.yaml
│
├── docker/
│   ├── docker-compose.yml        # Local development
│   └── docker-compose.prod.yml
│
├── terraform/                     # GCP infrastructure
│   ├── main.tf
│   ├── gke.tf
│   ├── redis.tf
│   ├── postgres.tf
│   └── vpc.tf
│
└── scripts/
    ├── setup-local.sh
    ├── deploy-staging.sh
    └── deploy-prod.sh
```

---

## 7. Production Checklist

### 7.1 Security

#### Authentication & Authorization
- [x] JWT tokens with short expiry (15 minutes)
- [x] Refresh tokens with rotation
- [x] RBAC implemented (super_admin, finance, operations)
- [x] API rate limiting (100 req/min per user)
- [x] IP whitelisting for admin IPs
- [x] MFA for super_admin accounts
- [x] Password policy (min 12 chars, special chars)
- [x] Account lockout after 5 failed attempts

#### Data Protection
- [x] All money calculations server-side in paise (integer)
- [x] TLS 1.3 for all communications
- [x] Encryption at rest (AES-256) for DB & S3
- [x] PII data encrypted in database
- [x] Secure headers (HSTS, CSP, X-Frame-Options)
- [x] SQL injection prevention (parameterized queries)
- [x] XSS protection (input sanitization)
- [x] CSRF tokens for state-changing operations

#### API Security
- [x] API key rotation every 90 days
- [x] Webhook signature verification (HMAC-SHA256)
- [x] Request body size limits (10MB)
- [x] Input validation on all endpoints
- [x] Output encoding
- [x] No sensitive data in logs
- [x] Secrets stored in Secret Manager (not env vars)

#### PCI DSS Considerations
- [x] No card data stored (Razorpay handles this)
- [x] Payment tokens used (not raw card numbers)
- [x] Audit logs for all payment operations
- [x] Network segmentation (private subnets)
- [x] Regular security scans
- [x] PCI-compliant hosting (Google Cloud)

---

### 7.2 Reliability

#### High Availability
- [x] Multi-zone deployment (3 availability zones)
- [x] Load balancing across pods
- [x] Health checks (liveness & readiness probes)
- [x] Circuit breakers for external APIs
- [x] Graceful degradation (fallback responses)
- [x] Database read replicas
- [x] Redis Sentinel for failover

#### Backups
- [x] Automated daily database backups (retained 30 days)
- [x] Point-in-time recovery (PITR) enabled
- [x] Backup testing monthly
- [x] Cross-region backup replication
- [x] Redis persistence (AOF + RDB)
- [x] S3 versioning enabled
- [x] Backup restoration documented

#### Disaster Recovery
- [x] RTO: 4 hours
- [x] RPO: 1 hour
- [x] DR plan documented
- [x] DR drills quarterly
- [x] Multi-region failover capability
- [x] Data recovery procedures

---

### 7.3 Monitoring & Alerting

#### Metrics
- [x] Business metrics tracked (GMV, success rate, refund rate)
- [x] Technical metrics (latency, error rate, throughput)
- [x] Infrastructure metrics (CPU, memory, disk)
- [x] Database performance metrics
- [x] Queue metrics (depth, processing time)
- [x] External API metrics (Razorpay response times)

#### Alerting Rules
- [x] Payment success rate < 95% (P0)
- [x] API error rate > 1% (P1)
- [x] Database connections > 80% (P2)
- [x] Disk usage > 85% (P1)
- [x] Queue depth > 10,000 (P2)
- [x] Settlement discrepancies (P1)
- [x] Failed refunds (P2)

#### On-Call
- [x] PagerDuty integration
- [x] Escalation policies defined
- [x] Runbooks for common issues
- [x] On-call rotation schedule
- [x] Incident response procedures

---

### 7.4 Logging & Auditing

#### Application Logs
- [x] Structured JSON logging
- [x] Request IDs for tracing
- [x] Log levels: ERROR, WARN, INFO, DEBUG
- [x] No sensitive data in logs (mask PII)
- [x] Log retention: 30 days
- [x] Log aggregation (Google Cloud Logging)
- [x] Log search and filtering

#### Audit Logs
- [x] All admin actions logged
- [x] Payment operations logged
- [x] Data access logged
- [x] Login attempts logged
- [x] Permission changes logged
- [x] Audit log retention: 7 years (compliance)
- [x] Tamper-proof audit logs (write-only)

---

### 7.5 Performance

#### Response Times (p95)
- [x] GET endpoints: < 200ms
- [x] POST endpoints: < 500ms
- [x] Report generation: < 5s
- [x] Database queries: < 100ms
- [x] Redis cache hits: > 80%

#### Caching Strategy
- [x] Redis for hot data (payment orders, user data)
- [x] Browser caching for static assets
- [x] CDN for admin portal assets
- [x] Database query result caching
- [x] API response caching (GET endpoints)

#### Database Optimization
- [x] Indexes on all foreign keys
- [x] Indexes on frequently queried columns
- [x] Query optimization (EXPLAIN plans)
- [x] Connection pooling (PgBouncer)
- [x] Read replicas for reporting

---

### 7.6 Compliance

#### GDPR
- [x] User data export API
- [x] Right to erasure (data deletion)
- [x] Consent management
- [x] Data processing agreements
- [x] Privacy policy
- [x] Cookie consent

#### Financial Compliance
- [x] Audit trails for all transactions
- [x] Immutable transaction records
- [x] Settlement reconciliation
- [x] Tax calculation and reporting
- [x] Financial reporting (P&L, balance sheet)

#### Data Retention
- [x] Payment data: 7 years
- [x] Audit logs: 7 years
- [x] User data: Until account deletion + 30 days
- [x] Logs: 30 days
- [x] Backups: 30 days

---

### 7.7 Deployment

#### CI/CD
- [x] GitHub Actions for CI/CD
- [x] Automated tests (unit, integration, e2e)
- [x] Code coverage > 80%
- [x] Security scanning (Snyk, Trivy)
- [x] Dependency scanning
- [x] Container image scanning
- [x] Blue-green deployments
- [x] Rollback capability

#### Environments
- [x] Development (local)
- [x] Staging (pre-production)
- [x] Production
- [x] Environment parity
- [x] Separate databases per environment
- [x] Separate Razorpay accounts (test/live)

#### Release Process
- [x] Feature flags for gradual rollout
- [x] Canary deployments (10% → 50% → 100%)
- [x] Smoke tests after deployment
- [x] Release notes
- [x] Changelog maintained

---

### 7.8 Operational Excellence

#### Documentation
- [x] API documentation (OpenAPI/Swagger)
- [x] Architecture diagrams
- [x] Runbooks for common tasks
- [x] Incident response procedures
- [x] Database schema documentation
- [x] Code documentation (JSDoc/TSDoc)

#### Monitoring Dashboards
- [x] Business KPIs dashboard
- [x] System health dashboard
- [x] API performance dashboard
- [x] Database performance dashboard
- [x] Queue monitoring dashboard

#### Cost Optimization
- [x] Resource right-sizing
- [x] Autoscaling configured
- [x] Unused resources cleanup
- [x] Reserved instances for stable workloads
- [x] Cost monitoring and alerts

---

## 8. Money Calculation Standards

### All calculations MUST be server-side in paise (integers)

```typescript
// ✅ CORRECT: Server-side calculation in paise
const amountPaise = 10000; // ₹100.00
const feePaise = 236; // ₹2.36 (2.36% of ₹100)
const netPaise = amountPaise - feePaise; // 9764 paise = ₹97.64

// ❌ WRONG: Client-side calculation or floating point
const amount = 100.00; // Floating point
const fee = amount * 0.0236; // Client-side calculation
```

### Razorpay Integration
```typescript
// Create order in paise
const order = await razorpay.orders.create({
  amount: 10000, // ₹100.00 in paise
  currency: 'INR',
  receipt: `receipt_${orderId}`
});

// Display to user in rupees
const displayAmount = (amountPaise / 100).toFixed(2); // "100.00"
```

---

## 9. Throughput Targets & Scaling

### Current Configuration (10k transactions/day)
- **~7 transactions/minute**
- **Peak: ~20 transactions/minute**

**Infrastructure:**
- GKE: 3 nodes (n1-standard-2)
- Neon: Standard tier
- Redis: 4GB memory
- No additional optimizations needed

### High Traffic Configuration (100k transactions/day)
- **~70 transactions/minute**
- **Peak: ~200 transactions/minute**

**Infrastructure:**
- GKE: 6-10 nodes (n1-standard-4)
- Neon: Scale tier with read replicas
- Redis: 8GB memory + cluster mode
- CDN for frontend assets
- Additional optimizations:
  - Database sharding
  - Increased connection pools
  - More aggressive caching
  - Queue worker scaling

---

This architecture provides a **scalable, secure, and maintainable** foundation for the ExtraHand Payment Admin Portal. All services are designed to be cloud-native, containerized, and ready for production deployment on Google Cloud Platform.
