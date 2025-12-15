# ExtraHand Admin Portal - Administrator Manual

## Table of Contents
1. [Getting Started](#1-getting-started)
2. [Dashboard Overview](#2-dashboard-overview)
3. [Payment Management](#3-payment-management)
4. [Refund Processing](#4-refund-processing)
5. [Settlement Management](#5-settlement-management)
6. [Dispute Handling](#6-dispute-handling)
7. [Payout Management](#7-payout-management)
8. [Report Generation](#8-report-generation)
9. [User Management](#9-user-management)
10. [API Key Management](#10-api-key-management)
11. [Settings & Configuration](#11-settings--configuration)

---

## 1. Getting Started

### 1.1 Logging In

1. Navigate to `https://admin.extrahand.com` (or `http://localhost:3002` for development)
2. Enter your email and password
3. Click **Sign In**

> **Note**: After 3 failed login attempts, your account will be locked for 15 minutes.

### 1.2 First-Time Setup

If you're a new super_admin, complete these steps:

1. **Change Password**: Settings → Security → Change Password
2. **Enable 2FA** (recommended): Settings → Security → Two-Factor Authentication
3. **Review Settings**: Settings → General → Review default configurations
4. **Invite Team**: Settings → Users → Invite team members

### 1.3 Understanding Roles

| Role | Description | Access Level |
|------|-------------|--------------|
| **Super Admin** | Full system access | All features |
| **Finance** | Financial operations | Payments, refunds, settlements, reports |
| **Operations** | Day-to-day operations | View payments, handle disputes |
| **Viewer** | Read-only access | View all, modify nothing |

---

## 2. Dashboard Overview

### 2.1 Key Metrics

The dashboard displays real-time metrics:

| Metric | Description |
|--------|-------------|
| **Total Revenue** | Sum of all captured payments (current month) |
| **Net Revenue** | Revenue minus refunds and fees |
| **Total Transactions** | Number of transactions processed |
| **Success Rate** | Percentage of successful payments |
| **Pending Refunds** | Refunds awaiting approval |
| **Open Disputes** | Active disputes requiring action |

### 2.2 Quick Actions

- **View Recent Payments**: Click on any payment row to see details
- **Process Refund**: Use the "Quick Refund" button
- **Generate Report**: Access Reports → Quick Generate
- **Search**: Use the global search bar (Ctrl+K)

### 2.3 Real-Time Notifications

The notification bell shows:
- New payments received
- Refund requests
- Dispute updates
- Settlement completions
- System alerts

---

## 3. Payment Management

### 3.1 Viewing Payments

**Navigation**: Sidebar → Payments

#### Payment List View

The payment list shows:
- Payment ID (click to copy)
- Customer email
- Amount (₹)
- Method (UPI/Card/Netbanking)
- Status
- Date/Time

#### Filtering Payments

Use the filter bar to narrow results:

| Filter | Options |
|--------|---------|
| Status | Created, Authorized, Captured, Failed, Refunded |
| Method | UPI, Card, Netbanking, Wallet |
| Date Range | Today, This Week, This Month, Custom |
| Amount Range | Min - Max |

#### Searching Payments

Search by:
- Payment ID
- Razorpay Payment ID
- Customer email
- Order ID

### 3.2 Payment Details

Click any payment to view:

```
┌─────────────────────────────────────────────────────────────┐
│ Payment Details                                              │
├─────────────────────────────────────────────────────────────┤
│ Payment ID:        pay_abc123def456                          │
│ Razorpay ID:       pay_xxxxxxxxxxxxx                         │
│ Order ID:          order_xxxxxxxxxxxxx                       │
│                                                              │
│ Amount:            ₹1,000.00                                 │
│ Fee:               ₹20.00 (2%)                               │
│ GST:               ₹3.60 (18% of fee)                        │
│ Net Amount:        ₹976.40                                   │
│                                                              │
│ Status:            ✓ Captured                                │
│ Method:            UPI                                       │
│ VPA:               user@paytm                                │
│                                                              │
│ Customer:          john@example.com                          │
│ Captured At:       2024-01-15 14:30:00 IST                  │
│                                                              │
│ [Initiate Refund]  [View Order]  [Download Receipt]          │
└─────────────────────────────────────────────────────────────┘
```

### 3.3 Payment Actions

| Action | Role Required | Description |
|--------|--------------|-------------|
| View Details | All | View payment information |
| Initiate Refund | Finance, Super Admin | Start refund process |
| Download Receipt | All | Generate payment receipt PDF |
| View Audit Log | Super Admin | See all actions on this payment |

### 3.4 Understanding Payment Statuses

| Status | Meaning | Next Steps |
|--------|---------|------------|
| **Created** | Order created, awaiting payment | Wait for customer action |
| **Authorized** | Payment authorized, awaiting capture | Auto-captures in 5 mins |
| **Captured** | Payment successful | Can initiate refund if needed |
| **Failed** | Payment failed | Review error, contact customer |
| **Refunded** | Full refund issued | No further action |
| **Partially Refunded** | Partial refund issued | Can issue more refunds |

---

## 4. Refund Processing

### 4.1 Initiating a Refund

**Method 1: From Payment Details**
1. Go to Payments → Click payment
2. Click **Initiate Refund**
3. Select refund type (Full/Partial)
4. Enter reason
5. Click **Submit for Approval**

**Method 2: From Refunds Page**
1. Go to Refunds → **New Refund**
2. Enter Payment ID
3. Select refund amount
4. Enter reason
5. Submit

### 4.2 Refund Workflow

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│  Requested  │───▶│   Pending   │───▶│  Approved   │───▶│  Processed  │
│             │    │  Approval   │    │             │    │             │
└─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘
                          │
                          ▼
                   ┌─────────────┐
                   │  Rejected   │
                   └─────────────┘
```

### 4.3 Approving/Rejecting Refunds

**For Finance/Super Admin users:**

1. Navigate to Refunds → Pending tab
2. Click on a refund request
3. Review details:
   - Original payment amount
   - Refund amount requested
   - Reason provided
   - Customer history
4. Click **Approve** or **Reject**
5. If rejecting, provide reason

### 4.4 Refund Types

| Type | Description | Fee Recovery |
|------|-------------|--------------|
| **Full Refund** | 100% of payment amount | No fee recovery |
| **Partial Refund** | Custom amount ≤ original | Prorated fee recovery |
| **Instant Refund** | Processed immediately (UPI only) | Standard + Instant fee |

### 4.5 Refund Timelines

| Payment Method | Normal Refund | Instant Refund |
|----------------|---------------|----------------|
| UPI | 5-7 days | Instant |
| Card | 5-10 days | Not available |
| Netbanking | 5-10 days | Not available |
| Wallet | 1-3 days | Instant |

### 4.6 Refund Edge Cases

| Scenario | How to Handle |
|----------|---------------|
| **Multiple partial refunds** | Each refund reduces available balance |
| **Refund > available balance** | System prevents overpayment |
| **Refund on disputed payment** | Must resolve dispute first |
| **Bank rejection** | Retry or contact customer for new bank details |

---

## 5. Settlement Management

### 5.1 Understanding Settlements

Settlements are bank transfers from Razorpay to your account:

```
Payment Captured → Razorpay Processing → Settlement → Bank Credit
     (T)               (T+1 to T+2)        (T+3)        (T+3)
```

### 5.2 Settlement Calculation

```
Gross Amount:     Sum of all payments in settlement window
(-) Refunds:      Refunds processed in the period
(-) Fees:         Razorpay processing fees (typically 2%)
(-) GST:          18% GST on fees
(-) Adjustments:  Chargebacks, disputes, etc.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Net Settlement:   Amount credited to your bank account
```

**Example Calculation:**
```
Gross Amount:     ₹1,00,000.00
(-) Refunds:      ₹   5,000.00
(-) Razorpay Fee: ₹   1,900.00 (2% of ₹95,000)
(-) GST on Fee:   ₹     342.00 (18% of ₹1,900)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Net Settlement:   ₹  92,758.00
```

### 5.3 Viewing Settlements

**Navigation**: Sidebar → Settlements

The settlements page shows:
- Settlement ID
- Date
- Gross amount
- Deductions
- Net amount
- UTR (Unique Transaction Reference)
- Status

### 5.4 Settlement Statuses

| Status | Meaning |
|--------|---------|
| **Pending** | Being processed by Razorpay |
| **Processed** | Transferred to bank |
| **Reconciled** | Matched with bank statement |
| **Failed** | Transfer failed (check bank details) |

### 5.5 Reconciliation

To reconcile settlements:

1. Go to Settlements → **Reconcile**
2. Upload bank statement (CSV/XLSX)
3. System matches UTR numbers
4. Review discrepancies
5. Mark as reconciled

**Reconciliation Status:**
- ✓ **Matched**: UTR found in bank statement
- ⚠ **Pending**: Not yet in bank statement
- ✗ **Discrepancy**: Amount mismatch

### 5.6 Exporting Settlements

1. Go to Settlements
2. Apply date filters
3. Click **Export**
4. Select format (CSV, XLSX, PDF)
5. Download file

---

## 6. Dispute Handling

### 6.1 Understanding Disputes

Disputes (chargebacks) occur when:
- Customer denies making payment
- Customer claims product/service not received
- Duplicate charge
- Credit not processed

### 6.2 Dispute Lifecycle

```
┌──────────┐    ┌─────────────┐    ┌──────────────┐    ┌──────────┐
│   Open   │───▶│ Under Review│───▶│ Pre-Arb/Arb  │───▶│   Won    │
│          │    │             │    │              │    │   Lost   │
└──────────┘    └─────────────┘    └──────────────┘    └──────────┘
                                          │
                                          ▼
                                   ┌──────────────┐
                                   │    Closed    │
                                   └──────────────┘
```

### 6.3 Dispute Phases

| Phase | Time Limit | Action Required |
|-------|------------|-----------------|
| **Chargeback** | 7-21 days | Submit evidence |
| **Pre-Arbitration** | 10-30 days | Additional evidence |
| **Arbitration** | 30-45 days | Final evidence |

### 6.4 Responding to Disputes

1. **Review Dispute**
   - Go to Disputes → Click dispute
   - Review customer claim
   - Check payment and order details

2. **Gather Evidence**
   - Delivery confirmation
   - Customer communication
   - Terms of service
   - Invoice/receipts
   - Any other relevant documents

3. **Submit Response**
   - Click **Respond**
   - Select response type: Accept or Contest
   - If contesting:
     - Provide detailed explanation
     - Upload evidence files (PDF, images)
     - Submit before deadline

4. **Track Status**
   - Monitor dispute status
   - Be prepared for escalation

### 6.5 Dispute Response Template

When contesting a dispute:

```
Subject: Response to Dispute [Dispute ID]

Dear Dispute Resolution Team,

We are contesting this dispute for the following reasons:

1. TRANSACTION DETAILS
   - Payment ID: [ID]
   - Amount: ₹[Amount]
   - Date: [Date]

2. SERVICE PROVIDED
   [Description of service/product delivered]

3. EVIDENCE ATTACHED
   - Invoice #[number]
   - Delivery confirmation
   - Customer communication records

4. CONCLUSION
   We believe this dispute is invalid because [reason].

Attached: [List of evidence files]
```

### 6.6 Preventing Disputes

- Clear product/service descriptions
- Transparent pricing
- Easy-to-find contact information
- Clear refund policy
- Quick customer support response

---

## 7. Payout Management

### 7.1 Understanding Payouts

Payouts are transfers to vendors/providers:

```
Provider completes task → Task verified → Payout created → Approved → Processed
```

### 7.2 Creating a Payout

1. Go to Payouts → **New Payout**
2. Enter:
   - Vendor ID
   - Amount
   - Bank account number
   - IFSC code
   - Mode (IMPS/NEFT/RTGS)
   - Narration (optional)
3. Submit for approval

### 7.3 Payout Approval

**For Finance/Super Admin:**

1. Go to Payouts → Pending
2. Review payout details
3. Verify bank details
4. Click **Approve** or **Reject**

### 7.4 Payout Modes

| Mode | Amount Limit | Settlement Time | Availability |
|------|--------------|-----------------|--------------|
| IMPS | Up to ₹5 lakhs | Instant | 24x7 |
| NEFT | No limit | 30 mins - 2 hours | Banking hours |
| RTGS | ₹2 lakhs+ | 30 mins | Banking hours |

### 7.5 Payout Statuses

| Status | Meaning |
|--------|---------|
| **Pending** | Awaiting approval |
| **Approved** | Approved, awaiting processing |
| **Processing** | Being processed by Razorpay |
| **Processed** | Successfully transferred |
| **Failed** | Transfer failed |
| **Reversed** | Amount returned to account |

---

## 8. Report Generation

### 8.1 Available Reports

| Report Type | Description | Frequency |
|-------------|-------------|-----------|
| **Daily Summary** | Daily transactions summary | Daily |
| **Monthly Summary** | Monthly financial overview | Monthly |
| **GST Report** | GST liability details | Monthly |
| **Commission Report** | Platform commission earned | Monthly |
| **Refund Report** | All refunds with reasons | On-demand |
| **Settlement Report** | Settlement reconciliation | On-demand |
| **Payout Report** | Vendor payouts | On-demand |

### 8.2 Generating a Report

1. Go to Reports → **Generate New**
2. Select report type
3. Choose date range
4. Select format (PDF/CSV/XLSX)
5. Click **Generate**
6. Wait for processing (typically 1-5 minutes)
7. Download when ready

### 8.3 Scheduled Reports

To set up automatic reports:

1. Go to Reports → **Scheduled**
2. Click **Add Schedule**
3. Configure:
   - Report type
   - Frequency (daily/weekly/monthly)
   - Time
   - Email recipients
4. Save

### 8.4 Report Formats

| Format | Best For |
|--------|----------|
| **PDF** | Sharing, printing, audit records |
| **CSV** | Data analysis, importing to systems |
| **XLSX** | Excel analysis, charts |

### 8.5 Report Contents

**Daily Summary Report includes:**
- Total transactions
- Total amount collected
- Payment method breakdown
- Success/failure rates
- Top customers
- Refunds processed
- Net revenue

**GST Report includes:**
- Transaction-wise GST breakdown
- CGST/SGST/IGST split
- Total tax collected
- Tax liability summary
- Input credit (on fees)

---

## 9. User Management

### 9.1 Viewing Users

**Navigation**: Settings → Users

The user list shows:
- Name
- Email
- Role
- Status (Active/Inactive)
- Last login
- Created date

### 9.2 Inviting New Users

1. Go to Settings → Users → **Invite User**
2. Enter:
   - Email address
   - Name
   - Role
3. Click **Send Invitation**
4. User receives email with setup link

### 9.3 Editing User Roles

1. Click user → **Edit**
2. Select new role
3. Save changes

> **Note**: Role changes take effect immediately

### 9.4 Deactivating Users

1. Click user → **Deactivate**
2. Confirm action
3. User is immediately logged out

### 9.5 Audit Trail

View user activity:
1. Click user → **Activity Log**
2. See all actions performed
3. Filter by date/action type

---

## 10. API Key Management

### 10.1 Creating API Keys

1. Go to Settings → API Keys → **Create Key**
2. Enter:
   - Key name (descriptive)
   - Permissions
   - Rate limit (requests/minute)
   - Expiry (optional)
3. Click **Create**
4. **Copy the key immediately** (shown only once)

### 10.2 API Key Permissions

| Permission | Access |
|------------|--------|
| `payments:read` | View payments |
| `payments:write` | Create orders, capture payments |
| `refunds:read` | View refunds |
| `refunds:write` | Create refund requests |
| `reports:read` | View reports |
| `reports:write` | Generate reports |

### 10.3 Revoking API Keys

1. Go to Settings → API Keys
2. Click key → **Revoke**
3. Confirm action
4. Key is immediately invalidated

### 10.4 API Key Best Practices

- Use descriptive names
- Set minimal required permissions
- Set expiry for temporary integrations
- Rotate keys regularly
- Never share keys in code/logs

---

## 11. Settings & Configuration

### 11.1 General Settings

**Navigation**: Settings → General

Configure:
- Company name
- Logo
- Timezone
- Currency
- Date format

### 11.2 Commission Settings

**Navigation**: Settings → Commission

| Setting | Description |
|---------|-------------|
| Default Rate | Standard commission % |
| Category Rates | Commission by service category |
| Minimum Amount | Minimum commission per transaction |
| Maximum Amount | Cap on commission |

### 11.3 Tax Settings

**Navigation**: Settings → Tax

Configure:
- GST rates
- TDS settings
- Tax calculation rules

### 11.4 Notification Settings

**Navigation**: Settings → Notifications

Configure alerts for:
- New payments
- Refund requests
- Large transactions
- Disputes
- Settlement arrivals
- System issues

### 11.5 Security Settings

**Navigation**: Settings → Security

- Change password
- Enable/disable 2FA
- View active sessions
- Session timeout setting
- IP restrictions

---

## Appendix A: Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl + K` | Global search |
| `Ctrl + /` | Help |
| `G + P` | Go to Payments |
| `G + R` | Go to Refunds |
| `G + S` | Go to Settlements |
| `G + D` | Go to Dashboard |
| `Esc` | Close modal/dialog |

---

## Appendix B: Glossary

| Term | Definition |
|------|------------|
| **UTR** | Unique Transaction Reference - bank transfer identifier |
| **IMPS** | Immediate Payment Service - instant bank transfer |
| **NEFT** | National Electronic Funds Transfer |
| **RTGS** | Real Time Gross Settlement |
| **GST** | Goods and Services Tax |
| **TDS** | Tax Deducted at Source |
| **VPA** | Virtual Payment Address (UPI ID) |
| **Chargeback** | Payment dispute initiated by customer's bank |

---

## Appendix C: Support

For assistance:
- Email: support@extrahand.com
- Phone: +91-XXX-XXX-XXXX
- Help Center: https://help.extrahand.com
- API Status: https://status.extrahand.com
