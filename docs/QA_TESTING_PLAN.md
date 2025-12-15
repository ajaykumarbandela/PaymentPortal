# ExtraHand Admin Portal - QA Testing Plan

## Table of Contents
1. [Overview](#1-overview)
2. [Test Environment Setup](#2-test-environment-setup)
3. [Payment Flow Testing](#3-payment-flow-testing)
4. [Refund Edge Cases](#4-refund-edge-cases)
5. [Webhook Replay Testing](#5-webhook-replay-testing)
6. [Payment Failure Handling](#6-payment-failure-handling)
7. [Settlement Mismatch Scenarios](#7-settlement-mismatch-scenarios)
8. [Security Testing](#8-security-testing)
9. [Load Testing Recommendations](#9-load-testing-recommendations)
10. [Test Data Management](#10-test-data-management)
11. [Automated Testing](#11-automated-testing)
12. [Test Reports](#12-test-reports)

---

## 1. Overview

### 1.1 Testing Objectives

- Ensure all payment flows work correctly
- Validate refund edge cases are handled properly
- Verify webhook processing reliability
- Test failure scenarios and recovery
- Validate settlement calculations
- Ensure system handles load appropriately

### 1.2 Test Types

| Type | Coverage | Environment |
|------|----------|-------------|
| Unit Tests | Individual functions | Local |
| Integration Tests | Service interactions | Staging |
| E2E Tests | Complete user flows | Staging |
| Load Tests | Performance under load | Dedicated |
| Security Tests | Vulnerability scanning | Staging |

### 1.3 Test Environments

| Environment | Purpose | Razorpay Mode |
|-------------|---------|---------------|
| Local | Development | Test |
| Staging | Pre-production testing | Test |
| Production | Live system | Live |

---

## 2. Test Environment Setup

### 2.1 Prerequisites

```bash
# Clone repository
git clone https://github.com/org/extrahand-admin.git

# Install dependencies
npm install

# Setup test database
docker-compose -f docker-compose.test.yml up -d

# Run migrations
npx prisma migrate deploy

# Seed test data
npm run seed:test
```

### 2.2 Test Configuration

Create `.env.test`:
```env
NODE_ENV=test
DATABASE_URL=postgresql://test:test@localhost:5433/extrahand_test
REDIS_URL=redis://localhost:6380
RAZORPAY_KEY_ID=rzp_test_xxxxx
RAZORPAY_KEY_SECRET=test_secret
JWT_SECRET=test-jwt-secret-for-testing-only
```

### 2.3 Razorpay Test Cards

| Card Number | Behavior |
|-------------|----------|
| 4111111111111111 | Success |
| 4000000000000002 | Declined |
| 4000000000000127 | Insufficient funds |
| 4000000000000069 | Expired card |
| 4000000000000101 | CVV failure |

### 2.4 Test UPI IDs

| UPI ID | Behavior |
|--------|----------|
| success@razorpay | Success |
| failure@razorpay | Failure |

---

## 3. Payment Flow Testing

### 3.1 Happy Path Tests

#### TC-PAY-001: Create Order Successfully
```
Precondition: Valid authenticated user
Steps:
  1. POST /api/orders with valid data
  2. Verify response contains razorpayOrderId
  3. Verify order created in database
  4. Verify order status is 'pending'
Expected: Order created with Razorpay order ID
```

#### TC-PAY-002: Capture Payment Successfully
```
Precondition: Valid order exists, payment completed on Razorpay
Steps:
  1. POST /api/payments/capture with valid signature
  2. Verify signature validation passes
  3. Verify payment captured in database
  4. Verify order status updated to 'paid'
Expected: Payment captured, order marked as paid
```

#### TC-PAY-003: Payment with UPI
```
Precondition: Valid order
Steps:
  1. Complete payment using UPI test ID
  2. Verify payment method stored correctly
  3. Verify VPA captured
Expected: UPI payment captured with VPA details
```

### 3.2 Edge Case Tests

#### TC-PAY-010: Duplicate Order Prevention
```
Precondition: Idempotency key already used
Steps:
  1. POST /api/orders with same Idempotency-Key
  2. Verify original order returned
  3. Verify no duplicate created
Expected: Returns existing order, no duplicate
```

#### TC-PAY-011: Order Amount Limits
```
Test Cases:
  - Amount = 0 → Should reject
  - Amount = 100 (₹1) → Minimum amount, should accept
  - Amount = 1000000000 (₹1 Crore) → Should accept
  - Amount = -100 → Should reject
  - Amount = null → Should reject
Expected: Proper validation for all cases
```

#### TC-PAY-012: Currency Validation
```
Test Cases:
  - currency = "INR" → Accept
  - currency = "USD" → Reject (not supported)
  - currency = "" → Use default (INR)
  - currency = "inr" → Accept (case insensitive)
Expected: Only INR accepted
```

#### TC-PAY-013: Signature Mismatch
```
Precondition: Valid order, payment completed
Steps:
  1. POST /api/payments/capture with invalid signature
  2. Verify error response
  3. Verify payment NOT captured
Expected: 400 error, payment not processed
```

---

## 4. Refund Edge Cases

### 4.1 Basic Refund Tests

#### TC-REF-001: Full Refund Success
```
Precondition: Captured payment exists
Steps:
  1. POST /api/refunds with paymentId (no amount)
  2. Verify refund request created with full amount
  3. Approve refund
  4. Verify Razorpay refund initiated
  5. Verify payment status updated
Expected: Full refund processed
```

#### TC-REF-002: Partial Refund Success
```
Precondition: Payment of ₹1000 captured
Steps:
  1. POST /api/refunds with amountPaise: 50000 (₹500)
  2. Approve refund
  3. Verify partial refund processed
  4. Verify remaining balance = ₹500
Expected: ₹500 refunded, ₹500 remaining
```

### 4.2 Edge Case Tests

#### TC-REF-010: Multiple Partial Refunds
```
Precondition: Payment of ₹1000
Steps:
  1. Issue refund ₹300 → Approve → Success
  2. Issue refund ₹300 → Approve → Success
  3. Issue refund ₹300 → Approve → Success
  4. Issue refund ₹200 → Should fail (exceeds balance)
Expected: Three refunds of ₹300, fourth rejected
```

#### TC-REF-011: Refund Amount > Payment
```
Precondition: Payment of ₹1000
Steps:
  1. POST /api/refunds with amountPaise: 200000 (₹2000)
Expected: 400 error "Refund amount exceeds payment amount"
```

#### TC-REF-012: Refund on Already Refunded Payment
```
Precondition: Payment fully refunded
Steps:
  1. Attempt another refund on same payment
Expected: 400 error "Payment already fully refunded"
```

#### TC-REF-013: Refund on Failed Payment
```
Precondition: Failed payment exists
Steps:
  1. POST /api/refunds with failed payment ID
Expected: 400 error "Cannot refund failed payment"
```

#### TC-REF-014: Refund on Pending Payment
```
Precondition: Order created but not captured
Steps:
  1. POST /api/refunds with pending payment ID
Expected: 400 error "Payment not yet captured"
```

#### TC-REF-015: Refund Approval After Rejection
```
Precondition: Refund request rejected
Steps:
  1. Attempt to approve rejected refund
Expected: 400 error "Cannot approve rejected refund"
```

#### TC-REF-016: Concurrent Refund Requests
```
Precondition: ₹1000 payment
Steps:
  1. Submit two ₹600 refund requests simultaneously
  2. Both approved simultaneously
Expected: One succeeds, one fails (race condition handling)
```

#### TC-REF-017: Refund with Speed = Normal
```
Precondition: Captured UPI payment
Steps:
  1. Create refund with speed: 'normal'
  2. Verify Razorpay API called with correct speed
Expected: Normal speed refund initiated
```

#### TC-REF-018: Refund with Speed = Instant
```
Precondition: Captured UPI payment
Steps:
  1. Create refund with speed: 'optimum' (instant where available)
  2. Verify instant refund processed
Expected: Instant refund for UPI, normal for card
```

### 4.3 Fee Handling Tests

#### TC-REF-020: Fee Proration on Partial Refund
```
Precondition: ₹1000 payment, ₹20 fee
Steps:
  1. Issue 50% refund (₹500)
  2. Verify prorated fee recovery
Expected: Fee refunded = ₹10 (50% of original fee)
```

#### TC-REF-021: Full Fee Refund on Full Refund
```
Precondition: ₹1000 payment, ₹20 fee
Steps:
  1. Issue full refund
  2. Verify fee handling
Expected: Full fee deducted from settlement
```

---

## 5. Webhook Replay Testing

### 5.1 Webhook Handling Tests

#### TC-WH-001: Valid Payment Webhook
```
Steps:
  1. Send payment.captured webhook with valid signature
  2. Verify signature validated
  3. Verify event processed
  4. Verify 200 response within 5 seconds
Expected: Webhook processed successfully
```

#### TC-WH-002: Invalid Signature
```
Steps:
  1. Send webhook with invalid signature
Expected: 400 error "Invalid signature"
```

#### TC-WH-003: Missing Signature Header
```
Steps:
  1. Send webhook without X-Razorpay-Signature header
Expected: 400 error "Signature required"
```

### 5.2 Replay/Idempotency Tests

#### TC-WH-010: Duplicate Webhook
```
Precondition: Webhook already processed
Steps:
  1. Replay same webhook event
  2. Verify idempotent handling
  3. Verify no duplicate processing
Expected: 200 OK, event not reprocessed
```

#### TC-WH-011: Out-of-Order Webhooks
```
Steps:
  1. Send payment.captured webhook
  2. Send payment.authorized webhook (should have come first)
  3. Verify state machine handles correctly
Expected: System handles out-of-order events
```

#### TC-WH-012: Webhook After Manual Capture
```
Precondition: Payment captured via API
Steps:
  1. Receive payment.captured webhook for same payment
  2. Verify no duplicate update
Expected: Idempotent handling
```

### 5.3 Webhook Performance Tests

#### TC-WH-020: Response Time Under Load
```
Steps:
  1. Send 100 webhooks in 1 minute
  2. Measure response times
Expected: All responses < 5 seconds
```

#### TC-WH-021: Concurrent Webhooks
```
Steps:
  1. Send 10 webhooks simultaneously
  2. Verify all processed correctly
Expected: All webhooks handled without race conditions
```

### 5.4 Webhook Failure Recovery

#### TC-WH-030: Temporary Database Failure
```
Steps:
  1. Send webhook during DB outage
  2. Return 5xx error
  3. Razorpay retries
  4. DB recovers
  5. Retry succeeds
Expected: Webhook processed on retry
```

#### TC-WH-031: Timeout Handling
```
Steps:
  1. Simulate slow processing (>30 seconds)
  2. Verify timeout handling
Expected: Graceful timeout, logged for retry
```

---

## 6. Payment Failure Handling

### 6.1 Payment Failure Tests

#### TC-FAIL-001: Card Declined
```
Steps:
  1. Create order
  2. Attempt payment with decline card
  3. Verify failure handled
  4. Verify order status = 'failed'
Expected: Clean failure handling, user notified
```

#### TC-FAIL-002: Insufficient Funds
```
Steps:
  1. Create order for large amount
  2. Use insufficient funds card
  3. Verify specific error message
Expected: "Insufficient funds" error displayed
```

#### TC-FAIL-003: CVV Failure
```
Steps:
  1. Attempt payment with wrong CVV
Expected: CVV validation error
```

#### TC-FAIL-004: Expired Card
```
Steps:
  1. Use expired card test number
Expected: "Card expired" error
```

### 6.2 Network Failure Tests

#### TC-FAIL-010: Timeout During Order Creation
```
Steps:
  1. Simulate Razorpay API timeout
  2. Verify timeout handling
  3. Verify retry logic
Expected: Graceful error, retry attempted
```

#### TC-FAIL-011: Network Error During Capture
```
Steps:
  1. Complete Razorpay payment
  2. Simulate network error during capture call
  3. Verify webhook fallback
Expected: Webhook updates payment status
```

#### TC-FAIL-012: Razorpay API Down
```
Steps:
  1. Mock Razorpay API returning 5xx
  2. Attempt operations
  3. Verify circuit breaker activates
Expected: Circuit breaker prevents cascade failure
```

### 6.3 Recovery Tests

#### TC-FAIL-020: Orphaned Payment Recovery
```
Precondition: Payment captured but order not updated
Steps:
  1. Run reconciliation job
  2. Verify orphaned payments found
  3. Verify order statuses corrected
Expected: Orders reconciled with Razorpay state
```

#### TC-FAIL-021: Manual Payment Status Update
```
Precondition: Admin identifies missed capture
Steps:
  1. Verify payment in Razorpay dashboard
  2. Manually trigger status sync
  3. Verify local status updated
Expected: Admin can force sync
```

---

## 7. Settlement Mismatch Scenarios

### 7.1 Settlement Calculation Tests

#### TC-SET-001: Basic Settlement Calculation
```
Given:
  - Payments: ₹10,000
  - Refunds: ₹1,000
  - Fee rate: 2%
  - GST rate: 18%
Calculate:
  - Gross: ₹10,000
  - Refunds: ₹1,000
  - Net for fee: ₹9,000
  - Fee: ₹180
  - GST: ₹32.40
  - Settlement: ₹8,787.60
Expected: System calculates correctly
```

#### TC-SET-002: Zero Settlement
```
Given:
  - Payments: ₹1,000
  - Refunds: ₹1,000
Expected: Settlement = ₹0
```

### 7.2 Mismatch Scenarios

#### TC-SET-010: Amount Mismatch
```
Precondition: Settlement received
Steps:
  1. Bank statement shows different amount than Razorpay
  2. Run reconciliation
  3. Identify discrepancy
Expected: Discrepancy flagged for manual review
```

#### TC-SET-011: Missing Settlement
```
Precondition: Settlement expected but not received
Steps:
  1. Wait past settlement due date
  2. Check settlement status
  3. Alert if missing
Expected: Alert generated for missing settlement
```

#### TC-SET-012: Extra Settlement
```
Precondition: Unexpected settlement received
Steps:
  1. Bank shows settlement not in system
  2. Run reconciliation
  3. Flag unknown settlement
Expected: Unknown settlement flagged
```

#### TC-SET-013: Partial Settlement
```
Precondition: Expected ₹10,000, received ₹8,000
Steps:
  1. Reconcile with bank statement
  2. Identify ₹2,000 difference
  3. Investigate
Expected: Difference tracked, reason logged
```

### 7.3 Settlement Edge Cases

#### TC-SET-020: Refund After Settlement
```
Precondition: Settlement already processed
Steps:
  1. Issue refund for included payment
  2. Verify refund deducted from next settlement
Expected: Refund handled in subsequent settlement
```

#### TC-SET-021: Dispute Adjustment
```
Precondition: Settlement processed
Steps:
  1. Dispute raised for included payment
  2. Dispute lost
  3. Verify adjustment in next settlement
Expected: Chargeback deducted from next settlement
```

#### TC-SET-022: Holiday Settlement Delay
```
Precondition: Settlement due on bank holiday
Steps:
  1. Verify settlement date adjusted
  2. Verify no false alerts
Expected: System accounts for holidays
```

---

## 8. Security Testing

### 8.1 Authentication Tests

#### TC-SEC-001: Invalid JWT
```
Steps:
  1. Call protected endpoint with invalid JWT
Expected: 401 Unauthorized
```

#### TC-SEC-002: Expired JWT
```
Steps:
  1. Wait for token to expire (15 minutes)
  2. Call protected endpoint
Expected: 401, refresh required
```

#### TC-SEC-003: Token Refresh
```
Steps:
  1. Use refresh token to get new access token
  2. Verify new token works
Expected: New access token issued
```

### 8.2 Authorization Tests

#### TC-SEC-010: Viewer Cannot Create Refund
```
Precondition: Logged in as viewer
Steps:
  1. POST /api/refunds
Expected: 403 Forbidden
```

#### TC-SEC-011: Operations Cannot Approve Refund
```
Precondition: Logged in as operations
Steps:
  1. POST /api/refunds/{id}/approve
Expected: 403 Forbidden
```

#### TC-SEC-012: Finance Can Approve Refund
```
Precondition: Logged in as finance
Steps:
  1. POST /api/refunds/{id}/approve
Expected: 200 OK, refund approved
```

### 8.3 Input Validation Tests

#### TC-SEC-020: SQL Injection
```
Steps:
  1. Send `'; DROP TABLE payments; --` as payment ID
Expected: Input sanitized, no SQL execution
```

#### TC-SEC-021: XSS Prevention
```
Steps:
  1. Send `<script>alert('xss')</script>` in notes field
Expected: HTML escaped in output
```

#### TC-SEC-022: Path Traversal
```
Steps:
  1. Request `/api/reports/../../../etc/passwd`
Expected: 404 or 400, no file access
```

---

## 9. Load Testing Recommendations

### 9.1 Load Test Scenarios

#### Scenario 1: Normal Load
```
Duration: 30 minutes
Users: 100 concurrent
Request Rate: 500 req/min
Mix:
  - 60% GET /payments
  - 20% POST /orders
  - 10% POST /refunds
  - 10% GET /reports
```

#### Scenario 2: Peak Load
```
Duration: 15 minutes
Users: 500 concurrent
Request Rate: 2000 req/min
Focus: Payment capture endpoint
```

#### Scenario 3: Webhook Stress
```
Duration: 5 minutes
Webhook Rate: 100/second
Verify:
  - All processed
  - No data loss
  - Response times < 5s
```

### 9.2 Performance Targets

| Metric | Target | Maximum |
|--------|--------|---------|
| API Response Time (P50) | < 100ms | 200ms |
| API Response Time (P95) | < 500ms | 1s |
| API Response Time (P99) | < 1s | 3s |
| Webhook Processing | < 1s | 5s |
| Error Rate | < 0.1% | 1% |
| Database Connection Pool | < 80% | 95% |

### 9.3 Load Testing Tools

```bash
# Using k6
k6 run load-tests/payment-flow.js

# Using Artillery
artillery run artillery-config.yml

# Using Apache Bench
ab -n 1000 -c 50 http://localhost:5002/api/payments
```

### 9.4 Sample k6 Script

```javascript
// load-tests/payment-flow.js
import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '2m', target: 100 },
    { duration: '5m', target: 100 },
    { duration: '2m', target: 200 },
    { duration: '5m', target: 200 },
    { duration: '2m', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.01'],
  },
};

export default function () {
  // Login
  const loginRes = http.post('http://localhost:5001/api/auth/login', 
    JSON.stringify({ email: 'test@test.com', password: 'test123' }),
    { headers: { 'Content-Type': 'application/json' } }
  );
  
  const token = loginRes.json('data.accessToken');
  
  // Get payments
  const paymentsRes = http.get('http://localhost:5002/api/payments', {
    headers: { Authorization: `Bearer ${token}` },
  });
  
  check(paymentsRes, {
    'status is 200': (r) => r.status === 200,
    'response time < 500ms': (r) => r.timings.duration < 500,
  });
  
  sleep(1);
}
```

### 9.5 Monitoring During Load Tests

Monitor these metrics:
- CPU/Memory usage per service
- Database query times
- Redis operations/second
- Error logs
- Response time distribution
- Connection pool utilization

---

## 10. Test Data Management

### 10.1 Test Data Seeding

```bash
# Seed minimal test data
npm run seed:minimal

# Seed full test data (payments, refunds, settlements)
npm run seed:full

# Seed specific scenario
npm run seed:refund-scenarios
npm run seed:dispute-scenarios
```

### 10.2 Test Data Cleanup

```bash
# Clean test database
npm run test:cleanup

# Reset to known state
npm run test:reset
```

### 10.3 Sample Test Data

```json
{
  "testPayments": [
    {
      "id": "test_pay_001",
      "amount": 100000,
      "status": "captured",
      "method": "upi"
    },
    {
      "id": "test_pay_002",
      "amount": 50000,
      "status": "captured",
      "method": "card"
    }
  ],
  "testRefunds": [
    {
      "paymentId": "test_pay_001",
      "amount": 50000,
      "status": "pending"
    }
  ]
}
```

---

## 11. Automated Testing

### 11.1 Test Execution

```bash
# Run all tests
npm test

# Run with coverage
npm run test:coverage

# Run specific test file
npm test -- payments.test.ts

# Run tests matching pattern
npm test -- --grep "refund"
```

### 11.2 CI/CD Integration

```yaml
# .github/workflows/test.yml
name: Tests
on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:14
        env:
          POSTGRES_DB: test
          POSTGRES_PASSWORD: test
        ports:
          - 5433:5432
      redis:
        image: redis:7
        ports:
          - 6380:6379

    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
      
      - run: npm ci
      - run: npx prisma migrate deploy
      - run: npm run test:coverage
      
      - uses: codecov/codecov-action@v3
```

### 11.3 Test Coverage Requirements

| Category | Minimum Coverage |
|----------|-----------------|
| Statements | 80% |
| Branches | 75% |
| Functions | 80% |
| Lines | 80% |

---

## 12. Test Reports

### 12.1 Report Format

Each test cycle should produce:

1. **Summary Report**
   - Total tests run
   - Pass/Fail counts
   - Duration
   - Coverage metrics

2. **Detailed Report**
   - Individual test results
   - Failure details
   - Screenshots (E2E)
   - Performance metrics

3. **Trend Report**
   - Test stability over time
   - Flaky test identification
   - Coverage trends

### 12.2 Bug Report Template

```markdown
## Bug Report

**Test Case**: TC-REF-016
**Priority**: High
**Environment**: Staging

### Description
Concurrent refund requests both succeed when only one should.

### Steps to Reproduce
1. Create payment of ₹1000
2. Submit two ₹600 refund requests simultaneously
3. Both requests approved

### Expected Result
First refund succeeds, second fails with "Insufficient balance"

### Actual Result
Both refunds succeed, total refunded = ₹1200 > payment amount

### Evidence
- Request logs: [link]
- Database state: [screenshot]
```

### 12.3 Test Sign-off Checklist

Before release:
- [ ] All unit tests passing
- [ ] All integration tests passing
- [ ] E2E tests passing
- [ ] Performance targets met
- [ ] Security tests passing
- [ ] Coverage requirements met
- [ ] No P0/P1 bugs open
- [ ] Regression tests passing

---

## Appendix A: Test Case Index

| ID | Category | Description |
|----|----------|-------------|
| TC-PAY-001 to TC-PAY-013 | Payments | Payment flow tests |
| TC-REF-001 to TC-REF-021 | Refunds | Refund edge cases |
| TC-WH-001 to TC-WH-031 | Webhooks | Webhook tests |
| TC-FAIL-001 to TC-FAIL-021 | Failures | Failure handling |
| TC-SET-001 to TC-SET-022 | Settlements | Settlement tests |
| TC-SEC-001 to TC-SEC-022 | Security | Security tests |

---

## Appendix B: Test Environment URLs

| Environment | Admin UI | API Gateway | 
|-------------|----------|-------------|
| Local | http://localhost:3002 | http://localhost:5000 |
| Staging | https://staging-admin.extrahand.com | https://staging-api.extrahand.com |
| Production | https://admin.extrahand.com | https://api.extrahand.com |
