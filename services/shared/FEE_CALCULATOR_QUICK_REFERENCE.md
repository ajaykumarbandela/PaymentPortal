# Fee Calculator - Quick Reference

## Quick Examples

### 1. Calculate Gateway Fee
```typescript
import { calculateGatewayFee } from './fee-calculator';

// UPI payment (free)
const upiFee = calculateGatewayFee(100000, 'upi');
// Returns: 0

// Credit card payment (2%)
const cardFee = calculateGatewayFee(100000, 'card', 'credit');
// Returns: 2000 (₹20)

// Net banking (flat ₹12)
const nbFee = calculateGatewayFee(50000, 'netbanking');
// Returns: 1200 (₹12)
```

### 2. Calculate GST
```typescript
import { calculateGstOnFee } from './fee-calculator';

// 18% GST on ₹20 fee
const gst = calculateGstOnFee(2000);
// Returns: 360 (₹3.60)
```

### 3. Calculate Platform Commission
```typescript
import { calculatePlatformCommission } from './fee-calculator';

// Flat commission
const flatCommission = calculatePlatformCommission(100000, {
  id: 'rule-1',
  name: 'Flat ₹50',
  type: 'flat',
  flatAmountPaise: 5000
});
// Returns: 5000

// Percentage commission
const percentCommission = calculatePlatformCommission(100000, {
  id: 'rule-2',
  name: '5%',
  type: 'percentage',
  percentage: 5.0
});
// Returns: 5000 (5% of ₹1000)

// Hybrid commission
const hybridCommission = calculatePlatformCommission(100000, {
  id: 'rule-3',
  name: 'Hybrid',
  type: 'hybrid',
  flatAmountPaise: 2000,
  percentage: 3.0
});
// Returns: 5000 (₹20 + 3%)

// Tiered commission
const tieredCommission = calculatePlatformCommission(150000, {
  id: 'rule-4',
  name: 'Tiered',
  type: 'tiered',
  tiers: [
    { minAmountPaise: 0, maxAmountPaise: 100000, percentage: 5.0 },
    { minAmountPaise: 100001, maxAmountPaise: Infinity, percentage: 3.0 }
  ]
});
// Returns: 6500 (5% on ₹1000 + 3% on ₹500)
```

### 4. Complete Fee Breakdown
```typescript
import { composeFeeBreakdown, formatPaiseToRupees } from './fee-calculator';

const breakdown = composeFeeBreakdown({
  amountPaise: 100000,
  method: 'card',
  cardType: 'credit',
  commissionRule: {
    id: 'rule-1',
    name: 'Standard',
    type: 'percentage',
    percentage: 5.0
  }
});

console.log(`
  Gross Amount: ${formatPaiseToRupees(breakdown.grossAmountPaise)}
  Gateway Fee: ${formatPaiseToRupees(breakdown.gatewayFeePaise)}
  GST: ${formatPaiseToRupees(breakdown.gstOnFeePaise)}
  Commission: ${formatPaiseToRupees(breakdown.platformCommissionPaise)}
  Net Settlement: ${formatPaiseToRupees(breakdown.netSettlementPaise)}
`);

// Output:
// Gross Amount: ₹1000.00
// Gateway Fee: ₹20.00
// GST: ₹3.60
// Commission: ₹50.00
// Net Settlement: ₹926.40
```

### 5. Partial Refund
```typescript
import { prorateForPartialRefund } from './fee-calculator';

// Original payment: ₹1000
// Refund: ₹300 (30%)
const refund = prorateForPartialRefund(
  100000,  // Original
  30000,   // Refund
  2000,    // Gateway fee
  360,     // GST
  5000     // Commission
);

console.log(`
  Customer Refund: ${formatPaiseToRupees(refund.totalRefundToCustomerPaise)}
  Gateway Fee Refund: ${formatPaiseToRupees(refund.refundedGatewayFeePaise)}
  GST Refund: ${formatPaiseToRupees(refund.refundedGstPaise)}
  Commission Refund: ${formatPaiseToRupees(refund.refundedCommissionPaise)}
  Net Impact: ${formatPaiseToRupees(refund.netRefundImpactPaise)}
`);

// Output:
// Customer Refund: ₹300.00
// Gateway Fee Refund: ₹6.00
// GST Refund: ₹1.08
// Commission Refund: ₹15.00
// Net Impact: ₹277.92
```

## Fee Structure Reference

| Payment Method | Fee | GST | Total Cost |
|---------------|-----|-----|------------|
| UPI | 0% | 0% | 0% |
| Debit Card | 0.9% | 18% on fee | ~1.06% |
| Credit Card | 2% | 18% on fee | ~2.36% |
| Net Banking | ₹12 flat | 18% on fee | ₹14.16 |
| Wallet | 2% | 18% on fee | ~2.36% |
| EMI | 2.5% | 18% on fee | ~2.95% |

## Rounding Examples

```typescript
import { bankersRound } from './fee-calculator';

bankersRound(0.5)  // 0 (rounds to even)
bankersRound(1.5)  // 2 (rounds to even)
bankersRound(2.5)  // 2 (rounds to even)
bankersRound(3.5)  // 4 (rounds to even)
bankersRound(1.4)  // 1
bankersRound(1.6)  // 2
```

## Common Scenarios

### Food Delivery
```typescript
// ₹500 order, UPI, 10% platform commission
composeFeeBreakdown({
  amountPaise: 50000,
  method: 'upi',
  commissionRule: { type: 'percentage', percentage: 10.0 }
});
// Net to Restaurant: ₹450 (₹500 - ₹50 commission)
```

### E-commerce
```typescript
// ₹2000 order, credit card, ₹20 + 2% commission
composeFeeBreakdown({
  amountPaise: 200000,
  method: 'card',
  cardType: 'credit',
  commissionRule: { type: 'hybrid', flatAmountPaise: 2000, percentage: 2.0 }
});
// Net to Seller: ₹1892.80
// (₹2000 - ₹40 gateway - ₹7.20 GST - ₹60 commission)
```

### B2B High Value
```typescript
// ₹50,000 transaction, net banking, tiered commission
composeFeeBreakdown({
  amountPaise: 5000000,
  method: 'netbanking',
  commissionRule: {
    type: 'tiered',
    tiers: [
      { minAmountPaise: 0, maxAmountPaise: 1000000, percentage: 3.0 },
      { minAmountPaise: 1000001, maxAmountPaise: Infinity, percentage: 1.5 }
    ]
  }
});
// Net to Business: ₹49,085.84
// (₹50,000 - ₹12 gateway - ₹2.16 GST - ₹900 commission)
```

## Testing

```bash
# Run tests
npm test fee-calculator.test.ts

# Run with coverage
npm test -- --coverage fee-calculator.test.ts
```

## Import

```typescript
import {
  calculateGatewayFee,
  calculateGstOnFee,
  calculatePlatformCommission,
  prorateForPartialRefund,
  composeFeeBreakdown,
  formatPaiseToRupees,
  bankersRound,
  validateCommissionRule,
  type CommissionRule,
  type FeeBreakdown,
  type PaymentMethod,
  type CardType,
} from '@extrahand/shared';
```

## Database Schema

```sql
CREATE TABLE commission_rules (
  id UUID PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  type VARCHAR(20) NOT NULL,
  flat_amount_paise INTEGER,
  percentage DECIMAL(5, 2),
  tiers JSONB,
  effective_from TIMESTAMP,
  effective_to TIMESTAMP,
  partner_id UUID,
  created_at TIMESTAMP DEFAULT NOW()
);
```

## Production Checklist

- [x] Use banker's rounding for all calculations
- [x] Store amounts in paise (integers)
- [x] Apply GST on gateway fees only
- [x] Log all fee calculations
- [x] Cache commission rules
- [x] Validate rule integrity
- [x] Handle edge cases (small/large amounts)
- [x] Reconcile fees daily
- [x] Version commission rules
- [x] Audit trail for changes

## Support

- Email: finance@extrahand.com
- Docs: [Full Documentation](./FEE_CALCULATOR_DOCS.md)
