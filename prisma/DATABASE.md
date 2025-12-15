# Database Schema Documentation

## Entity Relationship Diagram

```mermaid
erDiagram
    Customer ||--o{ Order : places
    Customer ||--o{ Payment : makes
    
    Order ||--o{ OrderItem : contains
    Order ||--o{ Payment : has
    
    Payment ||--o{ PaymentItem : contains
    Payment ||--o{ PaymentFee : incurs
    Payment ||--o{ GstTax : has
    Payment ||--o{ Refund : has
    Payment ||--o{ SettlementItem : included_in
    
    Settlement ||--o{ SettlementItem : contains
    SettlementItem }o--|| Payment : settles
    
    Refund }o--|| Payment : refunds
    Refund }o--o| AdminUser : initiated_by
    Refund }o--o| AdminUser : approved_by
    Refund }o--o| AdminUser : rejected_by
    
    AdminUser ||--o{ Permission : has
    AdminUser ||--o{ AuditLog : creates
    
    Customer {
        string id PK
        string email UK
        string phone
        string name
        jsonb metadata
        datetime createdAt
        datetime updatedAt
    }
    
    Order {
        string id PK
        string orderId UK
        string customerId FK
        int amountPaise
        string currency
        enum status
        jsonb metadata
        datetime createdAt
        datetime updatedAt
    }
    
    OrderItem {
        string id PK
        string orderId FK
        string name
        string description
        int quantity
        int pricePaise
        int totalPaise
        jsonb metadata
        datetime createdAt
    }
    
    Payment {
        string id PK
        string paymentId UK
        string razorpayOrderId UK
        string razorpayPaymentId UK
        string razorpaySignature
        string orderId FK
        string customerId FK
        int amountPaise
        string currency
        enum status
        enum method
        datetime capturedAt
        datetime failedAt
        string errorCode
        string errorDescription
        string receiptId
        jsonb notes
        jsonb metadata
        datetime createdAt
        datetime updatedAt
    }
    
    PaymentItem {
        string id PK
        string paymentId FK
        string name
        string description
        int quantity
        int amountPaise
        datetime createdAt
    }
    
    PaymentFee {
        string id PK
        string paymentId FK
        int razorpayFeePaise
        int gstPaise
        int totalFeePaise
        datetime createdAt
    }
    
    GstTax {
        string id PK
        string paymentId FK
        int cgstPaise
        int sgstPaise
        int igstPaise
        int totalGstPaise
        float gstRate
        datetime createdAt
    }
    
    Refund {
        string id PK
        string refundId UK
        string razorpayRefundId UK
        string paymentId FK
        int amountPaise
        string currency
        enum status
        string reason
        jsonb notes
        string initiatedBy FK
        string approvedBy FK
        string rejectedBy FK
        string rejectionReason
        datetime processedAt
        datetime failedAt
        string errorCode
        string errorDescription
        datetime createdAt
        datetime updatedAt
    }
    
    Settlement {
        string id PK
        string settlementId UK
        int amountPaise
        int feePaise
        int taxPaise
        int netPaise
        string currency
        enum status
        datetime settlementDate
        string utr
        jsonb metadata
        datetime createdAt
        datetime updatedAt
    }
    
    SettlementItem {
        string id PK
        string settlementId FK
        string paymentId FK
        int amountPaise
        int feePaise
        int taxPaise
        datetime createdAt
    }
    
    Payout {
        string id PK
        string payoutId UK
        string vendorId
        string vendorName
        int amountPaise
        string currency
        string status
        string accountNumber
        string ifscCode
        string bankName
        string utr
        datetime initiatedAt
        datetime completedAt
        datetime failedAt
        string errorCode
        string errorDescription
        jsonb metadata
        datetime createdAt
        datetime updatedAt
    }
    
    Dispute {
        string id PK
        string disputeId UK
        string paymentId
        int amountPaise
        int amountDeductedPaise
        string currency
        enum status
        string reason
        string reasonCode
        datetime respondBy
        datetime respondedAt
        string[] evidenceUrls
        string comments
        datetime wonAt
        datetime lostAt
        datetime closedAt
        jsonb metadata
        datetime createdAt
        datetime updatedAt
    }
    
    WebhookEvent {
        string id PK
        string eventId UK
        enum eventType
        jsonb payload
        string signature
        enum status
        datetime processedAt
        int attemptCount
        datetime lastAttemptAt
        string errorMessage
        datetime createdAt
        datetime updatedAt
    }
    
    IdempotencyKey {
        string id PK
        string key UK
        string requestPath
        string requestMethod
        jsonb requestBody
        int responseCode
        jsonb responseBody
        datetime expiresAt
        datetime createdAt
    }
    
    AdminUser {
        string id PK
        string email UK
        string passwordHash
        string name
        enum role
        boolean isActive
        datetime lastLoginAt
        jsonb metadata
        datetime createdAt
        datetime updatedAt
    }
    
    Permission {
        string id PK
        string userId FK
        string resource
        string action
        datetime createdAt
    }
    
    AuditLog {
        string id PK
        string userId FK
        enum action
        string resource
        string resourceId
        jsonb changes
        string ipAddress
        string userAgent
        datetime createdAt
    }
```

## Indexes Summary

### High-Performance Indexes

```sql
-- Customer indexes
CREATE INDEX idx_customers_email ON customers(email);
CREATE INDEX idx_customers_phone ON customers(phone);

-- Order indexes
CREATE INDEX idx_orders_order_id ON orders(order_id);
CREATE INDEX idx_orders_customer_id ON orders(customer_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_created_at ON orders(created_at);

-- Payment indexes (heavily optimized)
CREATE INDEX idx_payments_payment_id ON payments(payment_id);
CREATE INDEX idx_payments_razorpay_order_id ON payments(razorpay_order_id);
CREATE INDEX idx_payments_razorpay_payment_id ON payments(razorpay_payment_id);
CREATE INDEX idx_payments_order_id ON payments(order_id);
CREATE INDEX idx_payments_customer_id ON payments(customer_id);
CREATE INDEX idx_payments_status ON payments(status);
CREATE INDEX idx_payments_method ON payments(method);
CREATE INDEX idx_payments_created_at ON payments(created_at);
CREATE INDEX idx_payments_captured_at ON payments(captured_at);

-- Composite indexes for common queries
CREATE INDEX idx_payments_status_created_at ON payments(status, created_at);
CREATE INDEX idx_payments_status_method_created_at ON payments(status, method, created_at);

-- Refund indexes
CREATE INDEX idx_refunds_refund_id ON refunds(refund_id);
CREATE INDEX idx_refunds_razorpay_refund_id ON refunds(razorpay_refund_id);
CREATE INDEX idx_refunds_payment_id ON refunds(payment_id);
CREATE INDEX idx_refunds_status ON refunds(status);
CREATE INDEX idx_refunds_created_at ON refunds(created_at);
CREATE INDEX idx_refunds_status_created_at ON refunds(status, created_at);

-- Settlement indexes
CREATE INDEX idx_settlements_settlement_id ON settlements(settlement_id);
CREATE INDEX idx_settlements_status ON settlements(status);
CREATE INDEX idx_settlements_settlement_date ON settlements(settlement_date);
CREATE INDEX idx_settlements_created_at ON settlements(created_at);

-- GST Tax indexes
CREATE INDEX idx_gst_tax_payment_id ON gst_tax(payment_id);
CREATE INDEX idx_gst_tax_created_at ON gst_tax(created_at);

-- Webhook indexes
CREATE INDEX idx_webhook_events_event_id ON webhook_events(event_id);
CREATE INDEX idx_webhook_events_event_type ON webhook_events(event_type);
CREATE INDEX idx_webhook_events_status ON webhook_events(status);
CREATE INDEX idx_webhook_events_created_at ON webhook_events(created_at);
CREATE INDEX idx_webhook_events_status_event_type ON webhook_events(status, event_type);

-- Idempotency indexes
CREATE INDEX idx_idempotency_keys_key ON idempotency_keys(key);
CREATE INDEX idx_idempotency_keys_expires_at ON idempotency_keys(expires_at);

-- Admin indexes
CREATE INDEX idx_admin_users_email ON admin_users(email);
CREATE INDEX idx_admin_users_role ON admin_users(role);
CREATE INDEX idx_admin_users_is_active ON admin_users(is_active);

-- Audit log indexes
CREATE INDEX idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_action ON audit_logs(action);
CREATE INDEX idx_audit_logs_resource ON audit_logs(resource);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at);
CREATE INDEX idx_audit_logs_resource_resource_id ON audit_logs(resource, resource_id);
```

## Money Calculation Standards

**All monetary values MUST be stored as integers (paise)**

```typescript
// ✅ CORRECT
const amountPaise = 10000;  // ₹100.00
const feePaise = 236;        // ₹2.36
const netPaise = amountPaise - feePaise; // 9764 paise

// ❌ WRONG
const amount = 100.00;       // Floating point
const fee = 2.36;            // Floating point
```

## Foreign Key Relationships

```sql
-- Orders
orders.customer_id → customers.id (CASCADE)

-- Payments
payments.order_id → orders.id (CASCADE)
payments.customer_id → customers.id (CASCADE)

-- Payment Items
payment_items.payment_id → payments.id (CASCADE)
payment_fees.payment_id → payments.id (CASCADE)
gst_tax.payment_id → payments.id (CASCADE)

-- Refunds
refunds.payment_id → payments.id (CASCADE)
refunds.initiated_by → admin_users.id (SET NULL)
refunds.approved_by → admin_users.id (SET NULL)
refunds.rejected_by → admin_users.id (SET NULL)

-- Settlements
settlement_items.settlement_id → settlements.id (CASCADE)
settlement_items.payment_id → payments.id (CASCADE)

-- Admin
permissions.user_id → admin_users.id (CASCADE)
audit_logs.user_id → admin_users.id (SET NULL)
```
