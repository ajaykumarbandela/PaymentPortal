# Microservices API Examples

## Prerequisites

```bash
# Register a user and get access token
curl -X POST http://localhost:5001/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@extrahand.com",
    "password": "SecurePass123",
    "name": "Admin User",
    "role": "super_admin"
  }'

# Login to get JWT token
curl -X POST http://localhost:5001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@extrahand.com",
    "password": "SecurePass123"
  }'

# Save the accessToken from response
export TOKEN="your_access_token_here"
```

## Payment Flow (End-to-End)

### 1. Create Order

```bash
curl -X POST http://localhost:5002/api/orders \
  -H "Authorization: Bearer $TOKEN" \
  -H "Idempotency-Key: order-$(date +%s)" \
  -H "Content-Type: application/json" \
  -d '{
    "customerId": "cust_123",
    "amountPaise": 10000,
    "currency": "INR",
    "items": [
      {
        "name": "Task Completion Fee",
        "description": "Payment for task #123",
        "quantity": 1,
        "pricePaise": 10000
      }
    ],
    "notes": {
      "taskId": "123",
      "category": "financial-reporting"
    }
  }'
```

Response:
```json
{
  "success": true,
  "data": {
    "order": {
      "id": "...",
      "orderId": "order_xxx",
      "amountPaise": 10000,
      "status": "pending"
    },
    "razorpayOrderId": "order_xxx",
    "razorpayKeyId": "rzp_test_xxx"
  }
}
```

### 2. Capture Payment (after Razorpay checkout)

```bash
curl -X POST http://localhost:5002/api/payments/capture \
  -H "Authorization: Bearer $TOKEN" \
  -H "Idempotency-Key: capture-$(date +%s)" \
  -H "Content-Type: application/json" \
  -d '{
    "razorpayOrderId": "order_xxx",
    "razorpayPaymentId": "pay_xxx",
    "razorpaySignature": "signature_from_razorpay"
  }'
```

### 3. List Payments

```bash
# All payments
curl -X GET "http://localhost:5002/api/payments?page=1&limit=20" \
  -H "Authorization: Bearer $TOKEN"

# Filter by status
curl -X GET "http://localhost:5002/api/payments?status=captured&page=1&limit=20" \
  -H "Authorization: Bearer $TOKEN"

# Filter by method and date range
curl -X GET "http://localhost:5002/api/payments?method=upi&fromDate=2024-01-01&toDate=2024-12-31" \
  -H "Authorization: Bearer $TOKEN"
```

### 4. Get Payment Details

```bash
curl -X GET http://localhost:5002/api/payments/{payment_id} \
  -H "Authorization: Bearer $TOKEN"
```

## Refund Flow

### 1. Create Refund Request

```bash
# Full refund
curl -X POST http://localhost:5003/api/refunds \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "paymentId": "payment_id_here",
    "reason": "Customer requested refund",
    "notes": {
      "requestedBy": "customer@example.com"
    }
  }'

# Partial refund (50%)
curl -X POST http://localhost:5003/api/refunds \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "paymentId": "payment_id_here",
    "amountPaise": 5000,
    "reason": "Partial service delivered",
    "notes": {
      "percentage": "50%"
    }
  }'
```

### 2. Approve Refund (Finance/Admin only)

```bash
curl -X POST http://localhost:5003/api/refunds/{refund_id}/approve \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "approvalNotes": "Verified with customer support"
  }'
```

### 3. Reject Refund (Finance/Admin only)

```bash
curl -X POST http://localhost:5003/api/refunds/{refund_id}/reject \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "rejectionReason": "Insufficient proof of issue"
  }'
```

### 4. List Refunds

```bash
# All refunds
curl -X GET "http://localhost:5003/api/refunds?page=1&limit=20" \
  -H "Authorization: Bearer $TOKEN"

# Filter by status
curl -X GET "http://localhost:5003/api/refunds?status=pending" \
  -H "Authorization: Bearer $TOKEN"
```

## User Management

### List Users (Admin only)

```bash
curl -X GET http://localhost:5001/api/users \
  -H "Authorization: Bearer $TOKEN"
```

### Get User by ID

```bash
curl -X GET http://localhost:5001/api/users/{user_id} \
  -H "Authorization: Bearer $TOKEN"
```

### Update User

```bash
curl -X PATCH http://localhost:5001/api/users/{user_id} \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Updated Name",
    "isActive": true
  }'
```

### Grant Permission

```bash
curl -X POST http://localhost:5001/api/users/{user_id}/permissions \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "resource": "payments",
    "action": "view"
  }'
```

## Payment Statistics

```bash
# Overall stats
curl -X GET http://localhost:5002/api/payments/stats \
  -H "Authorization: Bearer $TOKEN"

# Stats for date range
curl -X GET "http://localhost:5002/api/payments/stats?fromDate=2024-01-01&toDate=2024-12-31" \
  -H "Authorization: Bearer $TOKEN"
```

Response:
```json
{
  "success": true,
  "data": {
    "totalPayments": 150,
    "capturedPayments": 140,
    "totalAmountPaise": 1500000,
    "totalFeePaise": 30000,
    "totalGstPaise": 5400
  }
}
```

## Testing Money Calculations

### Calculate Fee for Amount

```typescript
import { MoneyUtils } from '@extrahand/shared';

// ₹100.00
const amountPaise = 10000;
const fee = MoneyUtils.calculateRazorpayFee(amountPaise);

console.log(fee);
// {
//   razorpayFeePaise: 200,  // ₹2.00 (2%)
//   gstPaise: 36,            // ₹0.36 (18% of fee)
//   totalFeePaise: 236       // ₹2.36
// }
```

### Prorate Refund Fee

```typescript
const originalAmountPaise = 10000;  // ₹100.00
const refundAmountPaise = 5000;      // ₹50.00 (50% refund)
const originalFeePaise = 236;         // ₹2.36

const proratedFee = MoneyUtils.prorateRefundFee(
  originalAmountPaise,
  refundAmountPaise,
  originalFeePaise
);

console.log(proratedFee); // 118 paise (₹1.18)
```

## Webhook Testing

### Simulate Razorpay Webhook

```bash
# Generate signature
SECRET="whsec_xxxxxxxxxxxxxxxx"
PAYLOAD='{"event":"payment.captured","payload":{"payment":{"id":"pay_xxx"}}}'
SIGNATURE=$(echo -n "$PAYLOAD" | openssl dgst -sha256 -hmac "$SECRET" | cut -d ' ' -f 2)

# Send webhook
curl -X POST http://localhost:5006/api/webhooks/razorpay \
  -H "X-Razorpay-Signature: $SIGNATURE" \
  -H "Content-Type: application/json" \
  -d "$PAYLOAD"
```

## Health Checks

```bash
# Check all services
curl http://localhost:5001/health
curl http://localhost:5002/health
curl http://localhost:5003/health
curl http://localhost:5006/health
```

## PowerShell Examples

```powershell
# Register user
$body = @{
    email = "admin@extrahand.com"
    password = "SecurePass123"
    name = "Admin User"
    role = "super_admin"
} | ConvertTo-Json

Invoke-RestMethod -Uri "http://localhost:5001/api/auth/register" `
    -Method Post `
    -ContentType "application/json" `
    -Body $body

# Login
$loginBody = @{
    email = "admin@extrahand.com"
    password = "SecurePass123"
} | ConvertTo-Json

$response = Invoke-RestMethod -Uri "http://localhost:5001/api/auth/login" `
    -Method Post `
    -ContentType "application/json" `
    -Body $loginBody

$token = $response.data.accessToken

# List payments
$headers = @{
    Authorization = "Bearer $token"
}

Invoke-RestMethod -Uri "http://localhost:5002/api/payments?page=1&limit=20" `
    -Method Get `
    -Headers $headers
```
