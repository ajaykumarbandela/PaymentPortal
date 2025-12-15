import {
  bankersRound,
  calculateGatewayFee,
  calculateGstOnFee,
  calculatePlatformCommission,
  prorateForPartialRefund,
  composeFeeBreakdown,
  validateCommissionRule,
  formatPaiseToRupees,
  type CommissionRule,
  type PaymentMethod,
  type CardType,
} from './fee-calculator';

describe('Fee Calculator - Banker\'s Rounding', () => {
  describe('bankersRound', () => {
    it('should round 0.5 to nearest even (0)', () => {
      expect(bankersRound(0.5)).toBe(0);
    });

    it('should round 1.5 to nearest even (2)', () => {
      expect(bankersRound(1.5)).toBe(2);
    });

    it('should round 2.5 to nearest even (2)', () => {
      expect(bankersRound(2.5)).toBe(2);
    });

    it('should round 3.5 to nearest even (4)', () => {
      expect(bankersRound(3.5)).toBe(4);
    });

    it('should round 1.4 down to 1', () => {
      expect(bankersRound(1.4)).toBe(1);
    });

    it('should round 1.6 up to 2', () => {
      expect(bankersRound(1.6)).toBe(2);
    });

    it('should handle negative numbers', () => {
      expect(bankersRound(-0.5)).toBe(0);
      expect(bankersRound(-1.5)).toBe(-2);
      expect(bankersRound(-2.5)).toBe(-2);
    });

    it('should handle very small numbers', () => {
      expect(bankersRound(0.0001)).toBe(0);
      expect(bankersRound(0.9999)).toBe(1);
    });
  });
});

describe('Fee Calculator - Gateway Fees', () => {
  describe('calculateGatewayFee', () => {
    it('should calculate UPI fee (free)', () => {
      const fee = calculateGatewayFee(100000, 'upi');
      expect(fee).toBe(0);
    });

    it('should calculate credit card fee (2%)', () => {
      const fee = calculateGatewayFee(100000, 'card', 'credit');
      expect(fee).toBe(2000); // 2% of ₹1000
    });

    it('should calculate debit card fee (0.9%)', () => {
      const fee = calculateGatewayFee(100000, 'card', 'debit');
      expect(fee).toBe(900); // 0.9% of ₹1000
    });

    it('should calculate net banking flat fee', () => {
      const fee = calculateGatewayFee(50000, 'netbanking');
      expect(fee).toBe(1200); // Flat ₹12
    });

    it('should calculate wallet fee (2%)', () => {
      const fee = calculateGatewayFee(75000, 'wallet');
      expect(fee).toBe(1500); // 2% of ₹750
    });

    it('should apply banker\'s rounding on fractional paise', () => {
      // 0.9% of 100001 paise = 900.009 → 900 (banker's round)
      const fee = calculateGatewayFee(100001, 'card', 'debit');
      expect(fee).toBe(900);
    });

    it('should handle very small amounts', () => {
      const fee = calculateGatewayFee(100, 'card', 'credit'); // ₹1
      expect(fee).toBe(2); // 2% = 2 paise
    });

    it('should handle custom fee config', () => {
      const fee = calculateGatewayFee(100000, 'card', 'credit', {
        feePercentage: 3.0,
        minFeePaise: 1000,
      });
      expect(fee).toBe(3000); // 3% custom rate
    });

    it('should apply minimum fee constraint', () => {
      const fee = calculateGatewayFee(1000, 'card', 'credit', {
        feePercentage: 2.0,
        minFeePaise: 500,
      });
      expect(fee).toBe(500); // Min fee applies (2% of ₹10 = 20 paise < 500)
    });

    it('should apply maximum fee constraint', () => {
      const fee = calculateGatewayFee(1000000, 'card', 'credit', {
        feePercentage: 2.0,
        maxFeePaise: 10000,
      });
      expect(fee).toBe(10000); // Max fee applies (2% of ₹10000 = 20000 > 10000)
    });

    it('should throw error for zero amount', () => {
      expect(() => calculateGatewayFee(0, 'upi')).toThrow('Amount must be positive');
    });

    it('should throw error for negative amount', () => {
      expect(() => calculateGatewayFee(-1000, 'upi')).toThrow('Amount must be positive');
    });
  });
});

describe('Fee Calculator - GST', () => {
  describe('calculateGstOnFee', () => {
    it('should calculate 18% GST on fee', () => {
      const gst = calculateGstOnFee(2000); // ₹20 fee
      expect(gst).toBe(360); // 18% = ₹3.60
    });

    it('should calculate GST on net banking fee', () => {
      const gst = calculateGstOnFee(1200); // ₹12 fee
      expect(gst).toBe(216); // 18% = ₹2.16
    });

    it('should apply banker\'s rounding', () => {
      const gst = calculateGstOnFee(2778); // 18% = 499.94 → 500
      expect(gst).toBe(500);
    });

    it('should handle zero fee', () => {
      const gst = calculateGstOnFee(0);
      expect(gst).toBe(0);
    });

    it('should handle small fees', () => {
      const gst = calculateGstOnFee(10); // 18% = 1.8 → 2
      expect(gst).toBe(2);
    });

    it('should throw error for negative fee', () => {
      expect(() => calculateGstOnFee(-100)).toThrow('Fee cannot be negative');
    });
  });
});

describe('Fee Calculator - Platform Commission', () => {
  describe('calculatePlatformCommission - Flat', () => {
    it('should calculate flat commission', () => {
      const rule: CommissionRule = {
        id: 'rule-1',
        name: 'Flat ₹50',
        type: 'flat',
        flatAmountPaise: 5000,
      };

      const commission = calculatePlatformCommission(100000, rule);
      expect(commission).toBe(5000);
    });

    it('should apply flat commission regardless of amount', () => {
      const rule: CommissionRule = {
        id: 'rule-1',
        name: 'Flat ₹50',
        type: 'flat',
        flatAmountPaise: 5000,
      };

      expect(calculatePlatformCommission(10000, rule)).toBe(5000);
      expect(calculatePlatformCommission(1000000, rule)).toBe(5000);
    });
  });

  describe('calculatePlatformCommission - Percentage', () => {
    it('should calculate percentage commission', () => {
      const rule: CommissionRule = {
        id: 'rule-2',
        name: '5% Commission',
        type: 'percentage',
        percentage: 5.0,
      };

      const commission = calculatePlatformCommission(100000, rule);
      expect(commission).toBe(5000); // 5% of ₹1000
    });

    it('should apply banker\'s rounding', () => {
      const rule: CommissionRule = {
        id: 'rule-2',
        name: '5.5% Commission',
        type: 'percentage',
        percentage: 5.5,
      };

      const commission = calculatePlatformCommission(100001, rule);
      expect(commission).toBe(5500); // 5.5% of 100001 = 5500.055 → 5500
    });
  });

  describe('calculatePlatformCommission - Hybrid', () => {
    it('should calculate flat + percentage commission', () => {
      const rule: CommissionRule = {
        id: 'rule-3',
        name: 'Hybrid ₹20 + 3%',
        type: 'hybrid',
        flatAmountPaise: 2000,
        percentage: 3.0,
      };

      const commission = calculatePlatformCommission(100000, rule);
      expect(commission).toBe(5000); // ₹20 + 3% of ₹1000 = ₹20 + ₹30 = ₹50
    });
  });

  describe('calculatePlatformCommission - Tiered', () => {
    it('should calculate tiered commission (single tier)', () => {
      const rule: CommissionRule = {
        id: 'rule-4',
        name: 'Tiered Commission',
        type: 'tiered',
        tiers: [
          {
            minAmountPaise: 0,
            maxAmountPaise: 100000,
            percentage: 5.0,
          },
        ],
      };

      const commission = calculatePlatformCommission(50000, rule);
      expect(commission).toBe(2500); // 5% of ₹500
    });

    it('should calculate progressive tiered commission', () => {
      const rule: CommissionRule = {
        id: 'rule-5',
        name: 'Progressive Tiered',
        type: 'tiered',
        tiers: [
          {
            minAmountPaise: 0,
            maxAmountPaise: 100000,
            percentage: 5.0,
          },
          {
            minAmountPaise: 100001,
            maxAmountPaise: Infinity,
            percentage: 3.0,
          },
        ],
      };

      const commission = calculatePlatformCommission(150000, rule);
      // 5% on first ₹1000 = ₹50 = 5000 paise
      // 3% on remaining ₹500 = ₹15 = 1500 paise
      // Total = 6500 paise
      expect(commission).toBe(6500);
    });

    it('should handle tiered with flat base', () => {
      const rule: CommissionRule = {
        id: 'rule-6',
        name: 'Tiered with Flat',
        type: 'tiered',
        tiers: [
          {
            minAmountPaise: 0,
            maxAmountPaise: 100000,
            flatAmountPaise: 1000,
            percentage: 2.0,
          },
        ],
      };

      const commission = calculatePlatformCommission(50000, rule);
      expect(commission).toBe(2000); // ₹10 + 2% of ₹500 = ₹10 + ₹10 = ₹20
    });
  });

  describe('calculatePlatformCommission - Validation', () => {
    it('should throw error for zero amount', () => {
      const rule: CommissionRule = {
        id: 'rule-1',
        name: 'Test',
        type: 'flat',
        flatAmountPaise: 1000,
      };

      expect(() => calculatePlatformCommission(0, rule)).toThrow(
        'Amount must be positive'
      );
    });

    it('should throw error for expired rule', () => {
      const rule: CommissionRule = {
        id: 'rule-1',
        name: 'Expired Rule',
        type: 'flat',
        flatAmountPaise: 1000,
        effectiveTo: new Date('2020-01-01'),
      };

      expect(() => calculatePlatformCommission(100000, rule)).toThrow(
        'Commission rule has expired'
      );
    });

    it('should throw error for future rule', () => {
      const rule: CommissionRule = {
        id: 'rule-1',
        name: 'Future Rule',
        type: 'flat',
        flatAmountPaise: 1000,
        effectiveFrom: new Date('2030-01-01'),
      };

      expect(() => calculatePlatformCommission(100000, rule)).toThrow(
        'Commission rule not yet effective'
      );
    });
  });
});

describe('Fee Calculator - Proration', () => {
  describe('prorateForPartialRefund', () => {
    it('should prorate fees for 50% refund', () => {
      const result = prorateForPartialRefund(
        100000, // ₹1000 original
        50000, // ₹500 refund
        2000, // ₹20 gateway fee
        360, // ₹3.60 GST
        5000 // ₹50 commission
      );

      expect(result.refundedGatewayFeePaise).toBe(1000); // 50% of ₹20
      expect(result.refundedGstPaise).toBe(180); // 50% of ₹3.60
      expect(result.refundedCommissionPaise).toBe(2500); // 50% of ₹50
      expect(result.totalRefundToCustomerPaise).toBe(50000);
      expect(result.netRefundImpactPaise).toBe(46320); // ₹500 - ₹10 - ₹1.80 - ₹25
    });

    it('should prorate fees for 25% refund', () => {
      const result = prorateForPartialRefund(
        100000, // ₹1000
        25000, // ₹250 refund
        2000,
        360,
        5000
      );

      expect(result.refundedGatewayFeePaise).toBe(500); // 25% of ₹20
      expect(result.refundedGstPaise).toBe(90); // 25% of ₹3.60
      expect(result.refundedCommissionPaise).toBe(1250); // 25% of ₹50
      expect(result.netRefundImpactPaise).toBe(23160);
    });

    it('should handle full refund (100%)', () => {
      const result = prorateForPartialRefund(100000, 100000, 2000, 360, 5000);

      expect(result.refundedGatewayFeePaise).toBe(2000);
      expect(result.refundedGstPaise).toBe(360);
      expect(result.refundedCommissionPaise).toBe(5000);
      expect(result.netRefundImpactPaise).toBe(92640);
    });

    it('should apply banker\'s rounding on proration', () => {
      const result = prorateForPartialRefund(
        100000,
        33333, // 33.333% refund
        2000,
        360,
        5000
      );

      // 33.333% of each fee, rounded
      expect(result.refundedGatewayFeePaise).toBe(667);
      expect(result.refundedGstPaise).toBe(120);
      expect(result.refundedCommissionPaise).toBe(1667);
    });

    it('should throw error if refund exceeds original', () => {
      expect(() =>
        prorateForPartialRefund(100000, 150000, 2000, 360, 5000)
      ).toThrow('Refund amount cannot exceed original amount');
    });

    it('should throw error for zero amounts', () => {
      expect(() => prorateForPartialRefund(0, 50000, 2000, 360, 5000)).toThrow(
        'Amounts must be positive'
      );

      expect(() => prorateForPartialRefund(100000, 0, 2000, 360, 5000)).toThrow(
        'Amounts must be positive'
      );
    });
  });
});

describe('Fee Calculator - Fee Breakdown', () => {
  describe('composeFeeBreakdown', () => {
    it('should compose complete breakdown for UPI payment', () => {
      const breakdown = composeFeeBreakdown({
        amountPaise: 100000,
        method: 'upi',
        commissionRule: {
          id: 'rule-1',
          name: '5% Commission',
          type: 'percentage',
          percentage: 5.0,
        },
      });

      expect(breakdown.grossAmountPaise).toBe(100000);
      expect(breakdown.gatewayFeePaise).toBe(0); // UPI is free
      expect(breakdown.gstOnFeePaise).toBe(0);
      expect(breakdown.platformCommissionPaise).toBe(5000); // 5%
      expect(breakdown.netSettlementPaise).toBe(95000); // ₹1000 - ₹50
      expect(breakdown.meta.paymentMethod).toBe('upi');
    });

    it('should compose complete breakdown for credit card payment', () => {
      const breakdown = composeFeeBreakdown({
        amountPaise: 100000,
        method: 'card',
        cardType: 'credit',
        commissionRule: {
          id: 'rule-1',
          name: '5% Commission',
          type: 'percentage',
          percentage: 5.0,
        },
      });

      expect(breakdown.grossAmountPaise).toBe(100000);
      expect(breakdown.gatewayFeePaise).toBe(2000); // 2%
      expect(breakdown.gstOnFeePaise).toBe(360); // 18% of ₹20
      expect(breakdown.platformCommissionPaise).toBe(5000); // 5%
      expect(breakdown.netSettlementPaise).toBe(92640); // ₹1000 - ₹20 - ₹3.60 - ₹50
      expect(breakdown.meta.paymentMethod).toBe('card');
      expect(breakdown.meta.cardType).toBe('credit');
    });

    it('should handle payment without commission rule', () => {
      const breakdown = composeFeeBreakdown({
        amountPaise: 100000,
        method: 'netbanking',
      });

      expect(breakdown.grossAmountPaise).toBe(100000);
      expect(breakdown.gatewayFeePaise).toBe(1200); // Flat ₹12
      expect(breakdown.gstOnFeePaise).toBe(216); // 18% of ₹12
      expect(breakdown.platformCommissionPaise).toBe(0); // No rule
      expect(breakdown.netSettlementPaise).toBe(98584);
    });

    it('should include product GST if provided', () => {
      const breakdown = composeFeeBreakdown({
        amountPaise: 100000,
        method: 'upi',
        productGstPaise: 15254, // 18% GST on base ₹847.45
      });

      expect(breakdown.productGstPaise).toBe(15254);
      expect(breakdown.netSettlementPaise).toBe(100000); // Product GST doesn't affect settlement
    });

    it('should handle edge case: very small amount', () => {
      const breakdown = composeFeeBreakdown({
        amountPaise: 100, // ₹1
        method: 'card',
        cardType: 'credit',
      });

      expect(breakdown.grossAmountPaise).toBe(100);
      expect(breakdown.gatewayFeePaise).toBe(2); // 2% of ₹1
      expect(breakdown.gstOnFeePaise).toBe(0); // 18% of 2 paise = 0.36 → 0
      expect(breakdown.netSettlementPaise).toBe(98);
    });

    it('should handle edge case: large amount', () => {
      const breakdown = composeFeeBreakdown({
        amountPaise: 10000000, // ₹100,000
        method: 'card',
        cardType: 'debit',
        commissionRule: {
          id: 'rule-1',
          name: 'High Value',
          type: 'percentage',
          percentage: 2.0,
        },
      });

      expect(breakdown.grossAmountPaise).toBe(10000000);
      expect(breakdown.gatewayFeePaise).toBe(90000); // 0.9%
      expect(breakdown.gstOnFeePaise).toBe(16200); // 18% of ₹900
      expect(breakdown.platformCommissionPaise).toBe(200000); // 2%
      expect(breakdown.netSettlementPaise).toBe(9693800); // ₹96,938
    });
  });
});

describe('Fee Calculator - Utilities', () => {
  describe('formatPaiseToRupees', () => {
    it('should format paise to rupees', () => {
      expect(formatPaiseToRupees(100000)).toBe('₹1000.00');
      expect(formatPaiseToRupees(2000)).toBe('₹20.00');
      expect(formatPaiseToRupees(360)).toBe('₹3.60');
      expect(formatPaiseToRupees(1)).toBe('₹0.01');
    });
  });

  describe('validateCommissionRule', () => {
    it('should validate flat rule', () => {
      const rule: CommissionRule = {
        id: 'rule-1',
        name: 'Flat ₹50',
        type: 'flat',
        flatAmountPaise: 5000,
      };

      const result = validateCommissionRule(rule);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should invalidate flat rule without amount', () => {
      const rule: CommissionRule = {
        id: 'rule-1',
        name: 'Flat',
        type: 'flat',
      };

      const result = validateCommissionRule(rule);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Flat rule requires positive flatAmountPaise');
    });

    it('should validate percentage rule', () => {
      const rule: CommissionRule = {
        id: 'rule-1',
        name: '5%',
        type: 'percentage',
        percentage: 5.0,
      };

      const result = validateCommissionRule(rule);
      expect(result.valid).toBe(true);
    });

    it('should invalidate percentage > 100', () => {
      const rule: CommissionRule = {
        id: 'rule-1',
        name: 'Invalid',
        type: 'percentage',
        percentage: 150,
      };

      const result = validateCommissionRule(rule);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain(
        'Percentage rule requires percentage between 0 and 100'
      );
    });

    it('should validate tiered rule', () => {
      const rule: CommissionRule = {
        id: 'rule-1',
        name: 'Tiered',
        type: 'tiered',
        tiers: [
          { minAmountPaise: 0, maxAmountPaise: 100000, percentage: 5.0 },
          { minAmountPaise: 100001, maxAmountPaise: Infinity, percentage: 3.0 },
        ],
      };

      const result = validateCommissionRule(rule);
      expect(result.valid).toBe(true);
    });

    it('should invalidate tiered rule with invalid tier range', () => {
      const rule: CommissionRule = {
        id: 'rule-1',
        name: 'Invalid Tiered',
        type: 'tiered',
        tiers: [
          { minAmountPaise: 100000, maxAmountPaise: 50000, percentage: 5.0 },
        ],
      };

      const result = validateCommissionRule(rule);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain(
        'Tier 0: minAmountPaise must be less than maxAmountPaise'
      );
    });

    it('should invalidate rule with invalid date range', () => {
      const rule: CommissionRule = {
        id: 'rule-1',
        name: 'Invalid Dates',
        type: 'flat',
        flatAmountPaise: 5000,
        effectiveFrom: new Date('2025-12-31'),
        effectiveTo: new Date('2025-01-01'),
      };

      const result = validateCommissionRule(rule);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('effectiveFrom must be before effectiveTo');
    });
  });
});

describe('Fee Calculator - Real-World Scenarios', () => {
  it('should handle typical food delivery order', () => {
    // ₹500 order, UPI payment, 5% platform commission
    const breakdown = composeFeeBreakdown({
      amountPaise: 50000,
      method: 'upi',
      commissionRule: {
        id: 'food-commission',
        name: 'Food Delivery',
        type: 'percentage',
        percentage: 5.0,
      },
    });

    expect(breakdown.netSettlementPaise).toBe(47500); // ₹500 - ₹25 (5%)
  });

  it('should handle e-commerce order with credit card', () => {
    // ₹2000 order, credit card, ₹20 flat + 2% commission
    const breakdown = composeFeeBreakdown({
      amountPaise: 200000,
      method: 'card',
      cardType: 'credit',
      commissionRule: {
        id: 'ecommerce',
        name: 'E-commerce',
        type: 'hybrid',
        flatAmountPaise: 2000,
        percentage: 2.0,
      },
    });

    // Gateway: 2% of ₹2000 = ₹40 = 4000 paise
    // GST: 18% of ₹40 = ₹7.20 = 720 paise
    // Commission: ₹20 + 2% of ₹2000 = ₹20 + ₹40 = ₹60 = 6000 paise
    // Net: 200000 - 4000 - 720 - 6000 = 189280 paise = ₹1892.80
    expect(breakdown.gatewayFeePaise).toBe(4000);
    expect(breakdown.gstOnFeePaise).toBe(720);
    expect(breakdown.platformCommissionPaise).toBe(6000);
    expect(breakdown.netSettlementPaise).toBe(189280);
  });

  it('should handle partial refund scenario', () => {
    // Original: ₹1000 credit card payment
    // Refund: ₹300
    const original = composeFeeBreakdown({
      amountPaise: 100000,
      method: 'card',
      cardType: 'credit',
      commissionRule: {
        id: 'rule-1',
        name: 'Standard',
        type: 'percentage',
        percentage: 5.0,
      },
    });

    const refund = prorateForPartialRefund(
      100000,
      30000,
      original.gatewayFeePaise,
      original.gstOnFeePaise,
      original.platformCommissionPaise
    );

    expect(refund.totalRefundToCustomerPaise).toBe(30000); // ₹300 to customer
    expect(refund.refundedGatewayFeePaise).toBe(600); // 30% of ₹20
    expect(refund.refundedGstPaise).toBe(108); // 30% of ₹3.60
    expect(refund.refundedCommissionPaise).toBe(1500); // 30% of ₹50
    expect(refund.netRefundImpactPaise).toBe(27792); // Net impact on settlement
  });

  it('should handle high-value B2B transaction', () => {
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
            percentage: 3.0,
          },
          {
            minAmountPaise: 1000001,
            maxAmountPaise: Infinity,
            percentage: 1.5,
          },
        ],
      },
    });

    // Gateway: Flat ₹12 = 1200 paise
    // GST: 18% of ₹12 = 216 paise
    // Commission: 3% on first ₹10k + 1.5% on remaining ₹40k
    //   = ₹300 + ₹600 = ₹900 = 90000 paise
    expect(breakdown.gatewayFeePaise).toBe(1200);
    expect(breakdown.gstOnFeePaise).toBe(216);
    expect(breakdown.platformCommissionPaise).toBe(90000);
    expect(breakdown.netSettlementPaise).toBe(4908584); // ₹49,085.84
  });
});
