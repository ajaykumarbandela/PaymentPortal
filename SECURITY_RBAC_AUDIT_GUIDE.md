# Security, RBAC & Audit Implementation - Complete Guide

## 📚 Table of Contents

1. [Overview](#overview)
2. [Authentication & Authorization](#authentication--authorization)
3. [Role-Based Access Control (RBAC)](#role-based-access-control-rbac)
4. [Audit Logging](#audit-logging)
5. [IP Allowlisting](#ip-allowlisting)
6. [Rate Limiting](#rate-limiting)
7. [PII Handling](#pii-handling)
8. [Security Best Practices](#security-best-practices)
9. [Penetration Testing Checklist](#penetration-testing-checklist)
10. [Dependency Scanning](#dependency-scanning)

---

## Overview

The ExtraHand Payment Admin Portal implements enterprise-grade security with:
- ✅ JWT-based authentication with role enforcement
- ✅ Fine-grained RBAC with permissions
- ✅ Comprehensive audit logging
- ✅ IP allowlisting for webhooks
- ✅ Advanced rate limiting
- ✅ PII encryption and masking
- ✅ Automated security scanning

---

## Authentication & Authorization

### JWT Token System

**Location:** [`services/shared/src/utils/jwt.service.ts`](file:///e:/extrahanddummy/Adminportal/services/shared/src/utils/jwt.service.ts)

#### Token Types

1. **Access Token**
   - Lifetime: 15 minutes
   - Contains: userId, email, role, permissions
   - Signed with: `JWT_SECRET`

2. **Refresh Token**
   - Lifetime: 7 days
   - Contains: userId, sessionId
   - Signed with: `JWT_REFRESH_SECRET`

#### Token Structure

```json
{
  "userId": "uuid",
  "email": "user@example.com",
  "role": "super_admin",
  "permissions": ["view_payments", "issue_refunds", ...],
  "sessionId": "session-uuid",
  "iat": 1234567890,
  "exp": 1234568790
}
```

#### Usage

```typescript
import { JWTService } from '@extrahand/shared';

// Generate tokens
const { accessToken, refreshToken } = JWTService.generateTokenPair(
  userId,
  email,
  UserRole.FINANCE
);

// Verify token
const payload = JWTService.verifyAccessToken(token);

// Refresh access token
const newTokens = await JWTService.refreshAccessToken(
  refreshToken,
  getUserData
);
```

### Environment Variables

```bash
# JWT Configuration
JWT_SECRET=your-secret-key-min-32-characters
JWT_REFRESH_SECRET=your-refresh-secret-key
JWT_EXPIRES_IN=15m
```

---

## Role-Based Access Control (RBAC)

**Location:** [`services/shared/src/middleware/rbac.ts`](file:///e:/extrahanddummy/Adminportal/services/shared/src/middleware/rbac.ts)

### Roles

| Role | Description | Access Level |
|------|-------------|--------------|
| **super_admin** | Full system access | All permissions |
| **finance** | Financial operations | Payments, refunds, settlements, payouts |
| **operations** | Day-to-day operations | View/create payments, issue refunds |
| **viewer** | Read-only access | View-only access to all modules |

### Permissions Matrix

```typescript
// Payments
VIEW_PAYMENTS, CREATE_PAYMENTS, UPDATE_PAYMENTS, DELETE_PAYMENTS

// Refunds
VIEW_REFUNDS, ISSUE_REFUNDS, APPROVE_REFUNDS

// Settlements
VIEW_SETTLEMENTS, CREATE_SETTLEMENTS, UPDATE_SETTLEMENTS, APPROVE_SETTLEMENTS

// Payouts
VIEW_PAYOUTS, CREATE_PAYOUTS, APPROVE_PAYOUTS

// Users
VIEW_USERS, CREATE_USERS, UPDATE_USERS, DELETE_USERS

// Configuration
VIEW_CONFIG, UPDATE_CONFIG, UPDATE_TAX_RULES, UPDATE_COMMISSION_RULES

// Reports
VIEW_REPORTS, GENERATE_REPORTS, EXPORT_REPORTS
```

### Route Guards Usage

#### Require Specific Role

```typescript
import { requireFinance, requireSuperAdmin } from '@extrahand/shared';

// Only finance and super admin can access
router.get('/refunds', requireFinance, controller.getRefunds);

// Only super admin
router.post('/settings/tax-rules', requireSuperAdmin, controller.updateTaxRules);
```

#### Require Specific Permission

```typescript
import { canIssueRefund, canApproveRefund } from '@extrahand/shared';

// Require ISSUE_REFUNDS permission
router.post('/refunds', canIssueRefund, controller.issueRefund);

// Require APPROVE_REFUNDS permission
router.post('/refunds/:id/approve', canApproveRefund, controller.approveRefund);
```

#### Sensitive Actions

```typescript
import { 
  canEditSettlement,
  canApproveSettlement,
  canCreatePayout,
  canApprovePayout,
  canUpdateTaxRules,
  canUpdateCommissionRules 
} from '@extrahand/shared';

// Settlement editing (Finance + Super Admin)
router.put('/settlements/:id', canEditSettlement, controller.updateSettlement);

// Settlement approval (Finance + Super Admin)
router.post('/settlements/:id/approve', canApproveSettlement, controller.approveSettlement);

// Payout approval (Finance + Super Admin)
router.post('/payouts/:id/approve', canApprovePayout, controller.approvePayout);

// Tax rule changes (Super Admin only)
router.put('/settings/tax-rules/:id', canUpdateTaxRules, controller.updateTaxRule);

// Commission rule changes (Super Admin only)
router.put('/settings/commission-rules/:id', canUpdateCommissionRules, controller.updateCommissionRule);
```

### Next.js Middleware

**Location:** [`admin-ui/src/middleware.ts`](file:///e:/extrahanddummy/Adminportal/admin-ui/src/middleware.ts)

Protected routes at the edge:
- `/settings/*` - Super Admin only
- `/refunds/*` - Finance + Super Admin
- `/settlements/*` - Finance + Super Admin
- `/payouts/*` - Finance + Super Admin

---

## Audit Logging

**Location:** [`services/shared/src/middleware/audit-logger-enhanced.ts`](file:///e:/extrahanddummy/Adminportal/services/shared/src/middleware/audit-logger-enhanced.ts)

### Tracked Actions

```typescript
enum AuditAction {
  // Refunds
  REFUND_ISSUED,
  REFUND_APPROVED,
  
  // Payments
  PAYMENT_METHOD_UPDATED,
  
  // Settlements
  SETTLEMENT_UPDATED,
  SETTLEMENT_APPROVED,
  
  // Payouts
  PAYOUT_APPROVED,
  
  // Users
  ADMIN_USER_CREATED,
  USER_ROLE_CHANGED,
  
  // Configuration
  TAX_RULE_UPDATED,
  COMMISSION_RULE_UPDATED,
  
  // Security
  UNAUTHORIZED_ACCESS_ATTEMPT,
  PERMISSION_DENIED,
}
```

### Usage

```typescript
import { AuditLogger, AuditAction } from '@extrahand/shared';

const auditLogger = AuditLogger.getInstance(prisma);

// Log refund issued
await auditLogger.logRefundIssued(req, refundId, refundDetails);

// Log payment method update
await auditLogger.logPaymentMethodUpdated(
  req,
  paymentId,
  oldMethod,
  newMethod
);

// Log admin user created
await auditLogger.logAdminUserCreated(req, userId, userData);

// Log tax rule change
await auditLogger.logTaxRuleChange(req, ruleId, oldRule, newRule);

// Log settlement edit
await auditLogger.logSettlementEdit(req, settlementId, oldData, newData);
```

### Audit Log Structure

```typescript
interface AuditLogEntry {
  action: AuditAction;
  userId?: string;
  userEmail?: string;
  userRole?: string;
  ipAddress: string;
  userAgent: string;
  resource?: string;
  resourceId?: string;
  changes?: Record<string, any>;
  oldValue?: any;
  newValue?: any;
  success: boolean;
  errorMessage?: string;
  timestamp: Date;
  correlationId?: string;
}
```

### Middleware Usage

```typescript
import { auditSensitiveOperation, AuditAction } from '@extrahand/shared';

// Auto-log sensitive operations
router.post(
  '/refunds',
  authMiddleware,
  canIssueRefund,
  auditSensitiveOperation(AuditAction.REFUND_ISSUED),
  controller.issueRefund
);
```

---

## IP Allowlisting

**Location:** [`services/shared/src/utils/security.ts`](file:///e:/extrahanddummy/Adminportal/services/shared/src/utils/security.ts)

### Webhook IP Allowlisting

Only Razorpay's official IPs can access webhook endpoints:

```typescript
const RAZORPAY_IP_RANGES = [
  '3.6.127.0/25',
  '13.127.81.0/25',
  '52.66.218.0/25',
  '13.234.71.0/25',
  '13.126.105.0/25',
];
```

### Implementation

**Webhook Service:** [`services/webhook-service/src/server.ts`](file:///e:/extrahanddummy/Adminportal/services/webhook-service/src/server.ts)

```typescript
import { razorpayIPWhitelist } from '@extrahand/shared';

// Apply IP allowlist to all webhook routes
app.use('/api/webhooks', razorpayIPWhitelist);
```

### Custom IP Allowlisting

```typescript
import { customIPWhitelist } from '@extrahand/shared';

// Restrict admin panel access to office IPs
const OFFICE_IPS = ['203.0.113.0', '203.0.113.1'];
app.use('/admin', customIPWhitelist(OFFICE_IPS));
```

---

## Rate Limiting

**Location:** [`services/shared/src/utils/security.ts`](file:///e:/extrahanddummy/Adminportal/services/shared/src/utils/security.ts)

### Rate Limit Configurations

#### Public Endpoints
- Window: 15 minutes
- Max Requests: 100
- Purpose: General API protection

#### Webhook Endpoints
- Window: 1 minute
- Max Requests: 60
- Purpose: Prevent webhook flooding

#### Role-Based Rate Limiting

```typescript
import { rateLimitByRole } from '@extrahand/shared';

// Different limits for different roles
app.use(rateLimitByRole({
  [UserRole.SUPER_ADMIN]: 1000,
  [UserRole.FINANCE]: 500,
  [UserRole.OPERATIONS]: 300,
  [UserRole.VIEWER]: 100,
}));
```

### Headers

All rate-limited responses include:
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 85
X-RateLimit-Reset: 2024-01-15T10:30:00Z
```

---

## PII Handling

**Location:** [`services/shared/src/utils/security.ts`](file:///e:/extrahanddummy/Adminportal/services/shared/src/utils/security.ts)

### PII Fields

Automatically masked in logs:
- email, phone, mobile, phoneNumber
- address, ssn, aadhaar, pan
- creditCard, cardNumber, cvv
- accountNumber, ifsc, bankAccount
- dob, dateOfBirth

### Masking

```typescript
import { maskPII, sanitizeForLogging } from '@extrahand/shared';

// Mask PII in data
const masked = maskPII({
  email: 'user@example.com',
  phone: '9876543210',
  accountNumber: '1234567890',
});

// Output:
// {
//   email: 'us**********om',
//   phone: '98******10',
//   accountNumber: '12******90'
// }

// Safe logging
logger.info('User data', sanitizeForLogging(userData));
```

### Encryption

```typescript
import { encrypt, decrypt, hashData } from '@extrahand/shared';

// Encrypt sensitive data
const encrypted = encrypt('sensitive-data');

// Decrypt
const decrypted = decrypt(encrypted);

// One-way hash
const hashed = hashData('password');
```

---

## Security Best Practices

### 1. JWT Token Management

✅ Short-lived access tokens (15 min)
✅ Secure refresh token rotation
✅ Token blacklisting on logout
✅ Constant-time comparison
✅ Session tracking

### 2. Password Security

✅ bcrypt with salt rounds ≥ 12
✅ Minimum 12 characters
✅ Complexity requirements
✅ Password history (prevent reuse)
✅ MFA support (recommended)

### 3. API Security

✅ HTTPS only (TLS 1.2+)
✅ CORS configuration
✅ Helmet.js security headers
✅ Rate limiting
✅ Input validation (Zod schemas)
✅ SQL injection prevention (Prisma)
✅ XSS protection

### 4. Webhook Security

✅ IP allowlisting
✅ Signature verification
✅ Replay attack prevention
✅ Rate limiting
✅ Idempotency keys

### 5. Data Protection

✅ PII encryption at rest
✅ PII masking in logs
✅ Secure key management
✅ Regular backups
✅ Data retention policies

---

## Penetration Testing Checklist

### Authentication & Session Management

- [ ] **Weak Password Policy**
  - Test with passwords < 12 characters
  - Test without complexity requirements
  
- [ ] **JWT Token Vulnerabilities**
  - Attempt to forge tokens with weak secrets
  - Test token expiration enforcement
  - Try algorithm confusion attacks (alg: none)
  - Test token in URL parameters
  
- [ ] **Session Fixation**
  - Test if session ID changes after login
  - Try reusing old session IDs
  
- [ ] **Brute Force Protection**
  - Attempt multiple failed logins
  - Verify rate limiting kicks in
  - Test account lockout mechanism

### Authorization & Access Control

- [ ] **Vertical Privilege Escalation**
  - Viewer trying to access admin routes
  - Operations trying to approve refunds
  - Finance trying to create users
  
- [ ] **Horizontal Privilege Escalation**
  - User A accessing User B's resources
  - Modify userId in requests
  
- [ ] **IDOR (Insecure Direct Object References)**
  - Sequential ID enumeration
  - UUID prediction attempts
  - Missing ownership checks

- [ ] **Missing Function Level Access Control**
  - Direct API calls bypassing UI
  - Hidden admin endpoints
  - API documentation leaks

### Injection Attacks

- [ ] **SQL Injection**
  - Test all input fields with SQL payloads
  - Check query parameterization
  - Test stored procedures
  
- [ ] **NoSQL Injection**
  - MongoDB operator injection
  - JSON payload manipulation
  
- [ ] **XSS (Cross-Site Scripting)**
  - Stored XSS in user inputs
  - Reflected XSS in URL parameters
  - DOM-based XSS
  
- [ ] **Command Injection**
  - Test file upload/download features
  - Shell command in inputs

### API Security

- [ ] **Rate Limiting Bypass**
  - IP rotation
  - User-Agent rotation
  - Distributed requests
  
- [ ] **API Key Exposure**
  - Check public repositories
  - Browser dev tools
  - Mobile app decompilation
  
- [ ] **GraphQL Vulnerabilities** (if applicable)
  - Introspection enabled
  - Batch query attacks
  - Depth limit bypass

### Webhook Security

- [ ] **IP Allowlist Bypass**
  - X-Forwarded-For spoofing
  - Proxy abuse
  - IPv6 variants
  
- [ ] **Signature Bypass**
  - Missing signature check
  - Weak signature algorithm
  - Timing attack on verification
  
- [ ] **Replay Attacks**
  - Reuse old webhook payloads
  - Missing nonce/timestamp check

### Data Exposure

- [ ] **Sensitive Data in Logs**
  - PII in application logs
  - Credentials in error messages
  - Stack traces in production
  
- [ ] **Information Disclosure**
  - Verbose error messages
  - Debug endpoints enabled
  - Version information leakage
  
- [ ] **Mass Assignment**
  - Adding admin role via API
  - Modifying read-only fields

### File Upload

- [ ] **File Type Bypass**
  - Upload malicious files
  - MIME type manipulation
  - Extension bypass
  
- [ ] **Path Traversal**
  - ../../../etc/passwd
  - Zip slip vulnerabilities

### Business Logic

- [ ] **Race Conditions**
  - Concurrent refund requests
  - Double spending
  - Parallel API calls
  
- [ ] **Amount Manipulation**
  - Negative amounts
  - Zero amounts
  - Integer overflow
  
- [ ] **Workflow Bypass**
  - Skip approval steps
  - State manipulation

### Infrastructure

- [ ] **SSL/TLS Configuration**
  - Weak ciphers
  - Missing HSTS
  - Certificate validation
  
- [ ] **CORS Misconfiguration**
  - Wildcard origins
  - Credential exposure
  
- [ ] **Security Headers**
  - Missing CSP
  - X-Frame-Options
  - X-Content-Type-Options

### Testing Tools

```bash
# OWASP ZAP
docker run -t owasp/zap2docker-stable zap-baseline.py -t https://admin.extrahand.com

# Burp Suite
# Manual proxy testing

# sqlmap (SQL injection)
sqlmap -u "https://api.extrahand.com/payments?id=1" --batch

# Nuclei (vulnerability scanner)
nuclei -u https://admin.extrahand.com -t cves/ -t vulnerabilities/

# nikto (web server scanner)
nikto -h https://admin.extrahand.com
```

---

## Dependency Scanning

### Automated Scanning (GitHub Actions)

**Location:** [`.github/workflows/security-scan.yml`](file:///e:/.github/workflows/security-scan.yml) (to be created)

```yaml
name: Security Scan

on:
  push:
    branches: [main, develop]
  pull_request:
  schedule:
    - cron: '0 0 * * 0'  # Weekly

jobs:
  dependency-scan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      
      - name: Run Snyk
        uses: snyk/actions/node@master
        env:
          SNYK_TOKEN: ${{ secrets.SNYK_TOKEN }}
        with:
          args: --severity-threshold=high
      
      - name: Run npm audit
        run: npm audit --audit-level=high
      
      - name: Run Trivy
        uses: aquasecurity/trivy-action@master
        with:
          scan-type: 'fs'
          scan-ref: '.'
          format: 'sarif'
          output: 'trivy-results.sarif'
```

### Manual Scanning

```bash
# npm audit
npm audit
npm audit fix

# Snyk
npm install -g snyk
snyk auth
snyk test
snyk monitor

# Trivy
trivy fs .
trivy config .

# OWASP Dependency Check
dependency-check --project "ExtraHand" --scan . --format HTML

# retire.js (JavaScript libraries)
retire --path .
```

### Dependabot Configuration

**`.github/dependabot.yml`:**

```yaml
version: 2
updates:
  - package-ecosystem: "npm"
    directory: "/services"
    schedule:
      interval: "weekly"
    open-pull-requests-limit: 10
    
  - package-ecosystem: "npm"
    directory: "/admin-ui"
    schedule:
      interval: "weekly"
```

---

## Security Incident Response

### 1. Detection
- Monitor audit logs for suspicious activity
- Set up alerts in Sentry/Grafana
- Review failed authentication attempts

### 2. Response
- Immediate: Revoke compromised tokens
- Block malicious IPs
- Disable affected accounts
- Rotate secrets if compromised

### 3. Investigation
- Review audit logs
- Analyze attack vectors
- Identify scope of breach
- Document timeline

### 4. Recovery
- Patch vulnerabilities
- Reset credentials
- Notify affected users
- Update security measures

### 5. Post-Mortem
- Root cause analysis
- Update security policies
- Improve detection mechanisms
- Training and awareness

---

## Compliance & Auditing

### PCI DSS Compliance

- ✅ Encrypt card data
- ✅ Maintain secure network
- ✅ Implement access control
- ✅ Monitor and test networks
- ✅ Maintain information security policy

### GDPR Compliance

- ✅ Data encryption
- ✅ Right to erasure
- ✅ Data portability
- ✅ Breach notification
- ✅ Privacy by design

### Audit Log Retention

- Daily: 90 days
- Monthly: 2 years
- Annual: 7 years

---

## Contact

**Security Team:** security@extrahand.com
**Bug Bounty:** [https://extrahand.com/security](https://extrahand.com/security)

**Report vulnerabilities responsibly.**
