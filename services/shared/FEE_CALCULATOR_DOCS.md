# Fee Calculation Engine - Documentation

## Overview

Deterministic financial calculation utilities for payment processing with precise fee, commission, and GST calculations. All values are handled in **paise** (1 INR = 100 paise) to avoid floating-point precision issues.

## Table of Contents

1. [Rounding Strategy](#rounding-strategy)
2. [Gateway Fee Structure](#gateway-fee-structure)
3. [GST Rules](#gst-rules)
4. [Commission Models](#commission-models)
5. [API Reference](#api-reference)
6. [Usage Examples](#usage-examples)
7. [Database Integration](#database-integration)
8. [Testing](#testing)
9. [Production Considerations](#production-considerations)

---

## Rounding Strategy

### Banker's Rounding (Round Half to Even)

We use **banker's rounding** (IEEE 754 standard) for all financial calculations:

- **Fair over large datasets**: Reduces cumulative rounding bias
- **Industry standard**: Used by financial institutions globally
- **Mathematical correctness**: More accurate than traditional rounding

**Examples:**
```
0.5 → 0 (rounds to even)
1.5 → 2 (rounds to even)
2.5 → 2 (rounds to even)
3.5 → 4 (rounds to even)
1.4 → 1 (standard rounding)
1.6 → 2 (standard rounding)
```

**Justification:**
- Traditional rounding (always up on .5) creates upward bias
- Over 1 million transactions, banker's rounding eliminates ~₹5000+ bias
- Complies with international accounting standards

---

## Gateway Fee Structure

Based on **Razorpay's standard pricing** (as of 2024):

| Method | Fee Structure | Notes |
|--------|--------------|-------|
| UPI / RuPay | **0%** (Free) | Government initiative |
| Debit Card | **0.9%** | Domestic cards |
| Credit Card | **2%** | Domestic cards |
| Net Banking | **₹12 flat** | Per transaction |
| Wallet | **2%** | Paytm, PhonePe, etc. |
| EMI | **2.5%** | Installment payments |
| Pay Later | **2%** | BNPL services |
| International | **3%** | Foreign cards |

**All gateway fees are subject to 18% GST**

### Custom Fee Configuration

You can override default fees:

```typescript
calculateGatewayFee(100000, 'card', 'credit', {
  feePercentage: 3.0,      // Override to 3%
  minFeePaise: 1000,       // Minimum ₹10
  maxFeePaise: 10000,      // Maximum ₹100
})
```

---

## GST Rules

### Gateway Fee GST
- **Rate**: 18% (standard GST rate)
- **Applied on**: Payment gateway fees only
- **Example**: ₹20 gateway fee → ₹3.60 GST

### Platform Commission GST
- **B2B**: No GST on commission (reverse charge)
- **B2C**: GST may apply based on service classification
- **Current implementation**: No GST on platform commission

### Product GST
- Handled separately in product pricing
- Not part of settlement calculation
- Merchant responsible for GST filing

---

## Commission Models

### 1. Flat Commission

Fixed amount per transaction, regardless of value.

```typescript
{
  type: 'flat',
  flatAmountPaise: 5000  // ₹50 per transaction
}
```

**Use cases:**
- Fixed service charges
- Admin fees
- Processing charges

### 2. Percentage Commission

Variable amount based on transaction value.

```typescript
{
  type: 'percentage',
  percentage: 5.0  // 5% of transaction
}
```

**Use cases:**
- Revenue sharing
- Value-based pricing
- Standard commission

### 3. Hybrid Commission

Combination of flat + percentage.

```typescript
{
  type: 'hybrid',
  flatAmountPaise: 2000,  // ₹20 base
  percentage: 3.0         // + 3%
}
```

**Use cases:**
- Base charge + variable component
- Minimum guarantee + upside
- Covering fixed costs

### 4. Tiered Commission

Different rates for different amount brackets.

```typescript
{
  type: 'tiered',
  tiers: [
    {
      minAmountPaise: 0,
      maxAmountPaise: 100000,
      percentage: 5.0  // 5% on first ₹1000
    },
    {
      minAmountPaise: 100001,
      maxAmountPaise: Infinity,
      percentage: 3.0  // 3% on amount above ₹1000
    }
  ]
}
```

**Use cases:**
- Volume-based incentives
- Progressive pricing
- High-value transaction discounts

---

## API Reference

### `calculateGatewayFee()`

Calculate payment gateway fee.

```typescript
function calculateGatewayFee(
  amountPaise: number,
  method: PaymentMethod,
  cardType?: CardType,
  config?: Partial<GatewayFeeConfig>
): number
```

**Parameters:**
- `amountPaise` - Transaction amount in paise
- `method` - Payment method: `'upi'`, `'card'`, `'netbanking'`, `'wallet'`, `'emi'`, `'paylater'`
- `cardType` - (Optional) Card type: `'credit'`, `'debit'`, `'prepaid'`
- `config` - (Optional) Custom fee configuration

**Returns:** Gateway fee in paise

**Example:**
```typescript
const fee = calculateGatewayFee(100000, 'card', 'credit');
// Returns: 2000 (2% of ₹1000)
```

---

### `calculateGstOnFee()`

Calculate 18% GST on gateway fee.

```typescript
function calculateGstOnFee(feePaise: number): number
```

**Parameters:**
- `feePaise` - Fee amount in paise

**Returns:** GST amount in paise

**Example:**
```typescript
const gst = calculateGstOnFee(2000);
// Returns: 360 (18% of ₹20)
```

---

### `calculatePlatformCommission()`

Calculate platform commission based on rule.

```typescript
function calculatePlatformCommission(
  amountPaise: number,
  rule: CommissionRule
): number
```

**Parameters:**
- `amountPaise` - Transaction amount in paise
- `rule` - Commission rule configuration

**Returns:** Commission amount in paise

**Example:**
```typescript
const commission = calculatePlatformCommission(100000, {
  id: 'rule-1',
  name: '5% Standard',
  type: 'percentage',
  percentage: 5.0
});
// Returns: 5000 (5% of ₹1000)
```

---

### `prorateForPartialRefund()`

Prorate fees for partial refunds.

```typescript
function prorateForPartialRefund(
  originalAmountPaise: number,
  refundAmountPaise: number,
  originalGatewayFeePaise: number,
  originalGstPaise: number,
  originalCommissionPaise: number
): {
  refundedGatewayFeePaise: number;
  refundedGstPaise: number;
  refundedCommissionPaise: number;
  totalRefundToCustomerPaise: number;
  netRefundImpactPaise: number;
}
```

**Parameters:**
- All amounts in paise from original transaction

**Returns:** Prorated refund breakdown

**Example:**
```typescript
const refund = prorateForPartialRefund(
  100000,  // ₹1000 original
  50000,   // ₹500 refund (50%)
  2000,    // ₹20 gateway fee
  360,     // ₹3.60 GST
  5000     // ₹50 commission
);
// Returns: {
//   refundedGatewayFeePaise: 1000 (50% of ₹20)
//   refundedGstPaise: 180 (50% of ₹3.60)
//   refundedCommissionPaise: 2500 (50% of ₹50)
//   totalRefundToCustomerPaise: 50000
//   netRefundImpactPaise: 46320
// }
```

---

### `composeFeeBreakdown()`

Generate complete fee breakdown for a payment.

```typescript
function composeFeeBreakdown(payment: {
  amountPaise: number;
  method: PaymentMethod;
  cardType?: CardType;
  commissionRule?: CommissionRule;
  gatewayFeeConfig?: Partial<GatewayFeeConfig>;
  productGstPaise?: number;
}): FeeBreakdown
```

**Returns:**
```typescript
{
  grossAmountPaise: number;
  gatewayFeePaise: number;
  gstOnFeePaise: number;
  platformCommissionPaise: number;
  productGstPaise?: number;
  netSettlementPaise: number;
  meta: {
    paymentMethod: PaymentMethod;
    cardType?: CardType;
    commissionRuleId?: string;
    roundingAdjustmentPaise: number;
  }
}
```

**Example:**
```typescript
const breakdown = composeFeeBreakdown({
  amountPaise: 100000,
  method: 'card',
  cardType: 'credit',
  commissionRule: {
    id: 'standard',
    name: 'Standard 5%',
    type: 'percentage',
    percentage: 5.0
  }
});

// Returns: {
//   grossAmountPaise: 100000
//   gatewayFeePaise: 2000 (2%)
//   gstOnFeePaise: 360 (18% of ₹20)
//   platformCommissionPaise: 5000 (5%)
//   netSettlementPaise: 92640
//   meta: { ... }
// }
```

---

## Usage Examples

### Example 1: Food Delivery Order

```typescript
import { composeFeeBreakdown } from './fee-calculator';

// ₹500 order, UPI payment, 10% platform commission
const breakdown = composeFeeBreakdown({
  amountPaise: 50000,
  method: 'upi',
  commissionRule: {
    id: 'food-delivery',
    name: 'Food Delivery',
    type: 'percentage',
    percentage: 10.0
  }
});

console.log(`
  Order Amount: ${formatPaiseToRupees(breakdown.grossAmountPaise)}
  Gateway Fee: ${formatPaiseToRupees(breakdown.gatewayFeePaise)}
  GST: ${formatPaiseToRupees(breakdown.gstOnFeePaise)}
  Platform Commission: ${formatPaiseToRupees(breakdown.platformCommissionPaise)}
  Net Settlement: ${formatPaiseToRupees(breakdown.netSettlementPaise)}
`);

// Output:
// Order Amount: ₹500.00
// Gateway Fee: ₹0.00 (UPI is free)
// GST: ₹0.00
// Platform Commission: ₹50.00 (10%)
// Net Settlement: ₹450.00
```

### Example 2: E-commerce Credit Card Payment

```typescript
// ₹2000 order, credit card, ₹20 flat + 2% commission
const breakdown = composeFeeBreakdown({
  amountPaise: 200000,
  method: 'card',
  cardType: 'credit',
  commissionRule: {
    id: 'ecommerce',
    name: 'E-commerce Hybrid',
    type: 'hybrid',
    flatAmountPaise: 2000,  // ₹20
    percentage: 2.0          // + 2%
  }
});

// Gateway Fee: 2% of ₹2000 = ₹40 (4000 paise)
// GST: 18% of ₹40 = ₹7.20 (720 paise)
// Commission: ₹20 + 2% of ₹2000 = ₹20 + ₹40 = ₹60 (6000 paise)
// Net: ₹2000 - ₹40 - ₹7.20 - ₹60 = ₹1892.80 (189280 paise)

console.log(`Net Settlement: ${formatPaiseToRupees(breakdown.netSettlementPaise)}`);
// Output: Net Settlement: ₹1892.80
```

### Example 3: High-Value B2B Transaction

```typescript
// ₹50,000 transaction, net banking, tiered commission
const breakdown = composeFeeBreakdown({
  amountPaise: 5000000,
  method: 'netbanking',
  commissionRule: {
    id: 'b2b-tiered',
    name: 'B2B Tiered',
    type: 'tiered',
    tiers: [
      {
        minAmountPaise: 0,
        maxAmountPaise: 1000000,
        percentage: 3.0  // 3% on first ₹10,000
      },
      {
        minAmountPaise: 1000001,
        maxAmountPaise: Infinity,
        percentage: 1.5  // 1.5% on amount above ₹10,000
      }
    ]
  }
});

// Gateway: Flat ₹12 (1200 paise)
// GST: 18% of ₹12 = ₹2.16 (216 paise)
// Commission:
//   - First ₹10,000 @ 3% = ₹300 (30000 paise)
//   - Remaining ₹40,000 @ 1.5% = ₹600 (60000 paise)
//   - Total = ₹900 (90000 paise)
// Net: ₹50,000 - ₹12 - ₹2.16 - ₹900 = ₹49,085.84

console.log(`Net Settlement: ${formatPaiseToRupees(breakdown.netSettlementPaise)}`);
// Output: Net Settlement: ₹49085.84
```

### Example 4: Partial Refund

```typescript
// Original payment
const original = composeFeeBreakdown({
  amountPaise: 100000,
  method: 'card',
  cardType: 'credit',
  commissionRule: {
    id: 'standard',
    name: 'Standard',
    type: 'percentage',
    percentage: 5.0
  }
});

// Customer wants ₹300 refund (30% of order)
const refund = prorateForPartialRefund(
  100000,  // Original ₹1000
  30000,   // Refund ₹300
  original.gatewayFeePaise,
  original.gstOnFeePaise,
  original.platformCommissionPaise
);

console.log(`
  Refund to Customer: ${formatPaiseToRupees(refund.totalRefundToCustomerPaise)}
  Refunded Gateway Fee: ${formatPaiseToRupees(refund.refundedGatewayFeePaise)}
  Refunded GST: ${formatPaiseToRupees(refund.refundedGstPaise)}
  Refunded Commission: ${formatPaiseToRupees(refund.refundedCommissionPaise)}
  Net Refund Impact: ${formatPaiseToRupees(refund.netRefundImpactPaise)}
`);

// Output:
// Refund to Customer: ₹300.00
// Refunded Gateway Fee: ₹6.00 (30% of ₹20)
// Refunded GST: ₹1.08 (30% of ₹3.60)
// Refunded Commission: ₹15.00 (30% of ₹50)
// Net Refund Impact: ₹277.92
```

---

## Database Integration

### Commission Rules Table

Store commission rules in database for dynamic configuration:

```sql
CREATE TABLE commission_rules (
  id UUID PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  type VARCHAR(20) NOT NULL CHECK (type IN ('flat', 'percentage', 'hybrid', 'tiered')),
  flat_amount_paise INTEGER,
  percentage DECIMAL(5, 2),
  tiers JSONB,
  effective_from TIMESTAMP,
  effective_to TIMESTAMP,
  partner_id UUID REFERENCES partners(id),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_commission_rules_partner ON commission_rules(partner_id);
CREATE INDEX idx_commission_rules_dates ON commission_rules(effective_from, effective_to);
```

### Example Records

```sql
-- Flat commission
INSERT INTO commission_rules (id, name, type, flat_amount_paise)
VALUES ('rule-1', 'Flat ₹50', 'flat', 5000);

-- Percentage commission
INSERT INTO commission_rules (id, name, type, percentage)
VALUES ('rule-2', '5% Standard', 'percentage', 5.0);

-- Hybrid commission
INSERT INTO commission_rules (id, name, type, flat_amount_paise, percentage)
VALUES ('rule-3', 'Hybrid ₹20 + 3%', 'hybrid', 2000, 3.0);

-- Tiered commission
INSERT INTO commission_rules (id, name, type, tiers)
VALUES ('rule-4', 'Tiered Commission', 'tiered', '[
  {
    "minAmountPaise": 0,
    "maxAmountPaise": 100000,
    "percentage": 5.0
  },
  {
    "minAmountPaise": 100001,
    "maxAmountPaise": 999999999,
    "percentage": 3.0
  }
]');
```

### Loading Rules from Database

```typescript
import { PrismaClient } from '@prisma/client';
import { calculatePlatformCommission, type CommissionRule } from './fee-calculator';

const prisma = new PrismaClient();

async function getCommissionRule(ruleId: string): Promise<CommissionRule> {
  const dbRule = await prisma.commissionRule.findUnique({
    where: { id: ruleId }
  });

  if (!dbRule) {
    throw new Error('Commission rule not found');
  }

  return {
    id: dbRule.id,
    name: dbRule.name,
    type: dbRule.type as any,
    flatAmountPaise: dbRule.flatAmountPaise || undefined,
    percentage: dbRule.percentage || undefined,
    tiers: dbRule.tiers as any,
    effectiveFrom: dbRule.effectiveFrom || undefined,
    effectiveTo: dbRule.effectiveTo || undefined,
    partnerId: dbRule.partnerId || undefined,
  };
}

// Usage
const rule = await getCommissionRule('rule-1');
const commission = calculatePlatformCommission(100000, rule);
```

---

## Testing

Run comprehensive test suite:

```bash
npm test fee-calculator.test.ts
```

### Test Coverage

- ✅ Banker's rounding edge cases
- ✅ Gateway fees for all payment methods
- ✅ GST calculations
- ✅ Commission models (flat, percentage, hybrid, tiered)
- ✅ Proration for partial refunds
- ✅ Fee breakdown composition
- ✅ Validation functions
- ✅ Real-world scenarios
- ✅ Edge cases (small amounts, large amounts, rounding)

### Key Test Scenarios

```typescript
// Small amount handling
calculateGatewayFee(100, 'card', 'credit') // ₹1 order
// Expected: 2 paise (2%)

// Large amount handling
calculateGatewayFee(10000000, 'card', 'debit') // ₹100,000 order
// Expected: 90000 paise (0.9%)

// Rounding precision
calculateGatewayFee(100001, 'card', 'debit')
// Expected: 900 paise (banker's round 900.009)
```

---

## Production Considerations

### 1. Currency Precision

Always store amounts in **paise** (integers) to avoid floating-point errors:

```typescript
// ❌ Bad
const amount = 1000.50; // Floating point
const fee = amount * 0.02; // 20.009999999997

// ✅ Good
const amountPaise = 100050; // Integer paise
const feePaise = bankersRound((amountPaise * 2) / 100); // 2001
```

### 2. Audit Trail

Log all fee calculations:

```typescript
await prisma.auditLog.create({
  data: {
    userId: userId,
    action: 'fee_calculation',
    resource: 'payment',
    resourceId: paymentId,
    changes: {
      grossAmount: breakdown.grossAmountPaise,
      gatewayFee: breakdown.gatewayFeePaise,
      gst: breakdown.gstOnFeePaise,
      commission: breakdown.platformCommissionPaise,
      netSettlement: breakdown.netSettlementPaise,
      rounding: breakdown.meta.roundingAdjustmentPaise,
    },
  },
});
```

### 3. Fee Reconciliation

Daily reconciliation job:

```typescript
async function reconcileFees(date: Date) {
  const payments = await prisma.payment.findMany({
    where: {
      createdAt: {
        gte: startOfDay(date),
        lte: endOfDay(date),
      },
      status: 'captured',
    },
  });

  let totalCalculatedFees = 0;
  let totalActualFees = 0;

  for (const payment of payments) {
    const breakdown = composeFeeBreakdown({
      amountPaise: payment.amountPaise,
      method: payment.method,
      cardType: payment.cardType,
      commissionRule: await getCommissionRule(payment.ruleId),
    });

    totalCalculatedFees += breakdown.gatewayFeePaise + breakdown.gstOnFeePaise;
    totalActualFees += payment.gatewayFeePaise + payment.gstPaise;
  }

  if (totalCalculatedFees !== totalActualFees) {
    await sendAlert('Fee Reconciliation Mismatch', {
      calculated: totalCalculatedFees,
      actual: totalActualFees,
      difference: totalActualFees - totalCalculatedFees,
    });
  }
}
```

### 4. Rule Versioning

Track commission rule changes:

```sql
CREATE TABLE commission_rule_history (
  id UUID PRIMARY KEY,
  rule_id UUID REFERENCES commission_rules(id),
  name VARCHAR(255),
  type VARCHAR(20),
  flat_amount_paise INTEGER,
  percentage DECIMAL(5, 2),
  tiers JSONB,
  effective_from TIMESTAMP,
  effective_to TIMESTAMP,
  changed_by UUID REFERENCES users(id),
  changed_at TIMESTAMP DEFAULT NOW()
);
```

### 5. Performance Optimization

Cache frequently used rules:

```typescript
import NodeCache from 'node-cache';

const ruleCache = new NodeCache({ stdTTL: 3600 }); // 1 hour

async function getCachedRule(ruleId: string): Promise<CommissionRule> {
  const cached = ruleCache.get<CommissionRule>(ruleId);
  if (cached) return cached;

  const rule = await getCommissionRule(ruleId);
  ruleCache.set(ruleId, rule);
  return rule;
}
```

### 6. Error Handling

Fail gracefully with defaults:

```typescript
try {
  const commission = calculatePlatformCommission(amountPaise, rule);
} catch (error) {
  logger.error('Commission calculation failed', { error, amountPaise, rule });
  
  // Fallback to default rule
  const defaultRule = await getDefaultCommissionRule();
  const commission = calculatePlatformCommission(amountPaise, defaultRule);
}
```

---

## Support

For issues or questions:
- Email: finance@extrahand.com
- Docs: https://docs.extrahand.com/fees
- Support: https://support.extrahand.com
