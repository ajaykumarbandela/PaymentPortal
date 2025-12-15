/**
 * FEE CALCULATION ENGINE
 * ======================
 * Deterministic financial utilities for payment processing
 * 
 * ROUNDING STRATEGY: Banker's Rounding (Round Half to Even)
 * ---------------------------------------------------------
 * We use banker's rounding (IEEE 754 standard) for all calculations:
 * - More mathematically fair over large datasets
 * - Reduces cumulative rounding bias
 * - Industry standard for financial calculations
 * - Example: 0.5 → 0, 1.5 → 2, 2.5 → 2, 3.5 → 4
 * 
 * RAZORPAY FEE STRUCTURE (as of 2024)
 * ------------------------------------
 * UPI/RuPay: 0% (Free)
 * Debit Card: 0.4% to 1% (typically 0.9%)
 * Credit Card: 2%
 * Net Banking: ₹10 - ₹15 flat (we use ₹12 = 1200 paise)
 * Wallet: 2%
 * EMI: 2% - 3%
 * International: 3%
 * 
 * All fees subject to 18% GST
 * 
 * GST RULES
 * ---------
 * - GST is 18% on payment gateway fees
 * - GST is NOT charged on platform commission (if B2B)
 * - For B2C scenarios, product price may include GST
 * - We calculate GST separately on gateway fees only
 * 
 * COMMISSION RULES
 * ----------------
 * Platform commission can be:
 * 1. Flat amount (in paise)
 * 2. Percentage of transaction amount
 * 3. Hybrid (flat + percentage)
 * 4. Tiered (based on amount brackets)
 * 
 * Rules are configurable via database (CommissionRule table)
 * 
 * ALL VALUES IN PAISE (1 INR = 100 paise)
 */

export type FeePaymentMethod =
  | 'upi'
  | 'card'
  | 'netbanking'
  | 'wallet'
  | 'emi'
  | 'paylater';

export type CardType = 'credit' | 'debit' | 'prepaid';

export interface GatewayFeeConfig {
  method: FeePaymentMethod;
  cardType?: CardType;
  /** Fee percentage (e.g., 2.0 for 2%) */
  feePercentage?: number;
  /** Flat fee in paise */
  flatFeePaise?: number;
  /** Minimum fee in paise (for percentage-based fees) */
  minFeePaise?: number;
  /** Maximum fee in paise (cap) */
  maxFeePaise?: number;
}

export interface CommissionRule {
  id: string;
  name: string;
  type: 'flat' | 'percentage' | 'hybrid' | 'tiered';
  /** Flat amount in paise */
  flatAmountPaise?: number;
  /** Percentage (e.g., 5.0 for 5%) */
  percentage?: number;
  /** For tiered rules */
  tiers?: Array<{
    minAmountPaise: number;
    maxAmountPaise: number;
    flatAmountPaise?: number;
    percentage?: number;
  }>;
  /** Effective date range */
  effectiveFrom?: Date;
  effectiveTo?: Date;
  /** Merchant/partner specific */
  partnerId?: string;
}

export interface FeeBreakdown {
  /** Gross transaction amount in paise */
  grossAmountPaise: number;
  /** Gateway fee in paise */
  gatewayFeePaise: number;
  /** GST on gateway fee (18%) in paise */
  gstOnFeePaise: number;
  /** Platform commission in paise */
  platformCommissionPaise: number;
  /** Product GST if applicable (for display) */
  productGstPaise?: number;
  /** Net settlement to merchant in paise */
  netSettlementPaise: number;
  /** Calculation metadata */
  meta: {
    paymentMethod: FeePaymentMethod;
    cardType?: CardType;
    commissionRuleId?: string;
    roundingAdjustmentPaise: number;
  };
}

/**
 * Banker's rounding (Round Half to Even)
 * Standard IEEE 754 rounding mode
 */
export function bankersRound(value: number): number {
  const rounded = Math.round(value);
  const diff = Math.abs(value - rounded);

  // If exactly 0.5, round to nearest even number
  if (diff === 0.5) {
    return rounded % 2 === 0 ? rounded : Math.floor(value);
  }

  return rounded;
}

/**
 * Calculate gateway fee based on payment method
 * Uses Razorpay's standard fee structure
 * 
 * @param amountPaise - Transaction amount in paise
 * @param method - Payment method
 * @param cardType - Card type if method is 'card'
 * @param config - Optional custom fee configuration
 * @returns Gateway fee in paise
 * 
 * @example
 * calculateGatewayFee(100000, 'upi') // 0 (UPI is free)
 * calculateGatewayFee(100000, 'card', 'credit') // 2000 (2%)
 * calculateGatewayFee(50000, 'card', 'debit') // 450 (0.9%)
 * calculateGatewayFee(25000, 'netbanking') // 1200 (flat ₹12)
 */
export function calculateGatewayFee(
  amountPaise: number,
  method: FeePaymentMethod,
  cardType?: CardType,
  config?: Partial<GatewayFeeConfig>
): number {
  if (amountPaise <= 0) {
    throw new Error('Amount must be positive');
  }

  // Default Razorpay fee structure
  let feePercentage = 0;
  let flatFeePaise = 0;
  let minFeePaise = 0;
  let maxFeePaise = Infinity;

  // Apply method-specific defaults
  switch (method) {
    case 'upi':
      feePercentage = 0; // Free
      break;

    case 'card':
      if (cardType === 'credit') {
        feePercentage = 2.0;
      } else if (cardType === 'debit') {
        feePercentage = 0.9;
      } else {
        feePercentage = 1.0; // Prepaid/unknown
      }
      break;

    case 'netbanking':
      flatFeePaise = 1200; // ₹12
      break;

    case 'wallet':
      feePercentage = 2.0;
      break;

    case 'emi':
      feePercentage = 2.5;
      break;

    case 'paylater':
      feePercentage = 2.0;
      break;

    default:
      throw new Error(`Unknown payment method: ${method}`);
  }

  // Override with custom config
  if (config) {
    if (config.feePercentage !== undefined) feePercentage = config.feePercentage;
    if (config.flatFeePaise !== undefined) flatFeePaise = config.flatFeePaise;
    if (config.minFeePaise !== undefined) minFeePaise = config.minFeePaise;
    if (config.maxFeePaise !== undefined) maxFeePaise = config.maxFeePaise;
  }

  // Calculate fee
  let calculatedFee = flatFeePaise;

  if (feePercentage > 0) {
    const percentageFee = (amountPaise * feePercentage) / 100;
    calculatedFee += percentageFee;
  }

  // Apply min/max constraints
  calculatedFee = Math.max(minFeePaise, Math.min(maxFeePaise, calculatedFee));

  // Banker's rounding
  return bankersRound(calculatedFee);
}

/**
 * Calculate GST on fee (18% standard rate)
 * 
 * @param feePaise - Fee amount in paise
 * @returns GST amount in paise
 * 
 * @example
 * calculateGstOnFee(2000) // 360 (18% of ₹20)
 * calculateGstOnFee(1200) // 216 (18% of ₹12)
 */
export function calculateGstOnFee(feePaise: number): number {
  if (feePaise < 0) {
    throw new Error('Fee cannot be negative');
  }

  const gst = (feePaise * 18) / 100;
  return bankersRound(gst);
}

/**
 * Calculate platform commission based on rule
 * Supports flat, percentage, hybrid, and tiered models
 * 
 * @param amountPaise - Transaction amount in paise
 * @param rule - Commission rule configuration
 * @returns Commission amount in paise
 * 
 * @example
 * // Flat commission
 * calculatePlatformCommission(100000, { type: 'flat', flatAmountPaise: 5000 }) // 5000
 * 
 * // Percentage commission
 * calculatePlatformCommission(100000, { type: 'percentage', percentage: 5.0 }) // 5000 (5%)
 * 
 * // Hybrid commission
 * calculatePlatformCommission(100000, {
 *   type: 'hybrid',
 *   flatAmountPaise: 2000,
 *   percentage: 3.0
 * }) // 5000 (₹20 + 3%)
 * 
 * // Tiered commission
 * calculatePlatformCommission(150000, {
 *   type: 'tiered',
 *   tiers: [
 *     { minAmountPaise: 0, maxAmountPaise: 100000, percentage: 5.0 },
 *     { minAmountPaise: 100001, maxAmountPaise: Infinity, percentage: 3.0 }
 *   ]
 * }) // 6500 (5% on first ₹1000 + 3% on remaining ₹500)
 */
export function calculatePlatformCommission(
  amountPaise: number,
  rule: CommissionRule
): number {
  if (amountPaise <= 0) {
    throw new Error('Amount must be positive');
  }

  // Check if rule is currently effective
  const now = new Date();
  if (rule.effectiveFrom && now < rule.effectiveFrom) {
    throw new Error('Commission rule not yet effective');
  }
  if (rule.effectiveTo && now > rule.effectiveTo) {
    throw new Error('Commission rule has expired');
  }

  let commission = 0;

  switch (rule.type) {
    case 'flat':
      commission = rule.flatAmountPaise || 0;
      break;

    case 'percentage':
      if (!rule.percentage) {
        throw new Error('Percentage rule requires percentage value');
      }
      commission = (amountPaise * rule.percentage) / 100;
      break;

    case 'hybrid':
      if (!rule.percentage) {
        throw new Error('Hybrid rule requires percentage value');
      }
      commission = (rule.flatAmountPaise || 0) + (amountPaise * rule.percentage) / 100;
      break;

    case 'tiered':
      if (!rule.tiers || rule.tiers.length === 0) {
        throw new Error('Tiered rule requires tier definitions');
      }

      // Find applicable tier and calculate
      for (const tier of rule.tiers) {
        if (amountPaise >= tier.minAmountPaise && amountPaise <= tier.maxAmountPaise) {
          const tierBase = tier.flatAmountPaise || 0;
          const tierPercentage = tier.percentage || 0;
          commission = tierBase + (amountPaise * tierPercentage) / 100;
          break;
        }
      }

      // Progressive tiered calculation (if amount spans multiple tiers)
      if (commission === 0 && rule.tiers.length > 1) {
        let remainingAmount = amountPaise;

        for (const tier of rule.tiers.sort((a, b) => a.minAmountPaise - b.minAmountPaise)) {
          if (remainingAmount <= 0) break;

          const tierMax = Math.min(tier.maxAmountPaise, amountPaise);
          const tierAmount = Math.min(
            remainingAmount,
            tierMax - tier.minAmountPaise + 1
          );

          const tierBase = tier.flatAmountPaise || 0;
          const tierPercentage = tier.percentage || 0;
          commission += tierBase + (tierAmount * tierPercentage) / 100;

          remainingAmount -= tierAmount;
        }
      }
      break;

    default:
      throw new Error(`Unknown commission type: ${rule.type}`);
  }

  return bankersRound(commission);
}

/**
 * Prorate fees for partial refund
 * Proportionally reduces fees based on refund amount
 * 
 * @param originalAmountPaise - Original transaction amount
 * @param refundAmountPaise - Amount being refunded
 * @param originalGatewayFeePaise - Original gateway fee
 * @param originalGstPaise - Original GST on fee
 * @param originalCommissionPaise - Original platform commission
 * @returns Prorated fee amounts for refund
 * 
 * @example
 * prorateForPartialRefund(100000, 50000, 2000, 360, 5000)
 * // Returns: {
 * //   refundedGatewayFeePaise: 1000,
 * //   refundedGstPaise: 180,
 * //   refundedCommissionPaise: 2500,
 * //   totalRefundToCustomerPaise: 50000,
 * //   netRefundImpactPaise: 46320
 * // }
 */
export function prorateForPartialRefund(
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
} {
  if (originalAmountPaise <= 0 || refundAmountPaise <= 0) {
    throw new Error('Amounts must be positive');
  }

  if (refundAmountPaise > originalAmountPaise) {
    throw new Error('Refund amount cannot exceed original amount');
  }

  // Calculate proration ratio
  const ratio = refundAmountPaise / originalAmountPaise;

  // Prorate each fee component
  const refundedGatewayFeePaise = bankersRound(originalGatewayFeePaise * ratio);
  const refundedGstPaise = bankersRound(originalGstPaise * ratio);
  const refundedCommissionPaise = bankersRound(originalCommissionPaise * ratio);

  // Net impact on settlement
  const netRefundImpactPaise =
    refundAmountPaise -
    refundedGatewayFeePaise -
    refundedGstPaise -
    refundedCommissionPaise;

  return {
    refundedGatewayFeePaise,
    refundedGstPaise,
    refundedCommissionPaise,
    totalRefundToCustomerPaise: refundAmountPaise,
    netRefundImpactPaise,
  };
}

/**
 * Compose complete fee breakdown for a payment
 * Calculates all fee components and net settlement
 * 
 * @param payment - Payment details
 * @returns Complete fee breakdown
 * 
 * @example
 * composeFeeBreakdown({
 *   amountPaise: 100000,
 *   method: 'card',
 *   cardType: 'credit',
 *   commissionRule: { type: 'percentage', percentage: 5.0 }
 * })
 * // Returns: {
 * //   grossAmountPaise: 100000,
 * //   gatewayFeePaise: 2000,
 * //   gstOnFeePaise: 360,
 * //   platformCommissionPaise: 5000,
 * //   netSettlementPaise: 92640,
 * //   meta: { ... }
 * // }
 */
export function composeFeeBreakdown(payment: {
  amountPaise: number;
  method: FeePaymentMethod,
  cardType?: CardType,
  commissionRule?: CommissionRule,
  gatewayFeeConfig?: Partial<GatewayFeeConfig>,
  productGstPaise?: number,
}): FeeBreakdown {
  const {
    amountPaise,
    method,
    cardType,
    commissionRule,
    gatewayFeeConfig,
    productGstPaise,
  } = payment;

  // Calculate gateway fee
  const gatewayFeePaise = calculateGatewayFee(
    amountPaise,
    method,
    cardType,
    gatewayFeeConfig
  );

  // Calculate GST on gateway fee
  const gstOnFeePaise = calculateGstOnFee(gatewayFeePaise);

  // Calculate platform commission
  let platformCommissionPaise = 0;
  let commissionRuleId: string | undefined;

  if (commissionRule) {
    platformCommissionPaise = calculatePlatformCommission(amountPaise, commissionRule);
    commissionRuleId = commissionRule.id;
  }

  // Calculate net settlement
  const totalDeductions = gatewayFeePaise + gstOnFeePaise + platformCommissionPaise;
  const netSettlementPaise = amountPaise - totalDeductions;

  // Track rounding adjustments
  const preciseNetSettlement =
    amountPaise -
    ((amountPaise * (gatewayFeeConfig?.feePercentage || 0)) / 100 +
      (gatewayFeeConfig?.flatFeePaise || 0)) -
    (((amountPaise * (gatewayFeeConfig?.feePercentage || 0)) / 100 +
      (gatewayFeeConfig?.flatFeePaise || 0)) *
      18) /
      100 -
    (commissionRule?.type === 'percentage'
      ? (amountPaise * (commissionRule.percentage || 0)) / 100
      : commissionRule?.flatAmountPaise || 0);

  const roundingAdjustmentPaise = netSettlementPaise - Math.floor(preciseNetSettlement);

  return {
    grossAmountPaise: amountPaise,
    gatewayFeePaise,
    gstOnFeePaise,
    platformCommissionPaise,
    productGstPaise,
    netSettlementPaise,
    meta: {
      paymentMethod: method,
      cardType,
      commissionRuleId,
      roundingAdjustmentPaise,
    },
  };
}

/**
 * Format paise to rupees for display
 */
export function formatPaiseToRupees(paise: number): string {
  return `₹${(paise / 100).toFixed(2)}`;
}

/**
 * Validate commission rule integrity
 */
export function validateCommissionRule(rule: CommissionRule): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (!rule.id || !rule.name || !rule.type) {
    errors.push('Rule must have id, name, and type');
  }

  switch (rule.type) {
    case 'flat':
      if (!rule.flatAmountPaise || rule.flatAmountPaise <= 0) {
        errors.push('Flat rule requires positive flatAmountPaise');
      }
      break;

    case 'percentage':
      if (!rule.percentage || rule.percentage <= 0 || rule.percentage > 100) {
        errors.push('Percentage rule requires percentage between 0 and 100');
      }
      break;

    case 'hybrid':
      if (!rule.percentage || rule.percentage <= 0) {
        errors.push('Hybrid rule requires positive percentage');
      }
      if (!rule.flatAmountPaise || rule.flatAmountPaise <= 0) {
        errors.push('Hybrid rule requires positive flatAmountPaise');
      }
      break;

    case 'tiered':
      if (!rule.tiers || rule.tiers.length === 0) {
        errors.push('Tiered rule requires at least one tier');
      } else {
        rule.tiers.forEach((tier, idx) => {
          if (tier.minAmountPaise >= tier.maxAmountPaise) {
            errors.push(`Tier ${idx}: minAmountPaise must be less than maxAmountPaise`);
          }
          if (!tier.percentage && !tier.flatAmountPaise) {
            errors.push(`Tier ${idx}: must have percentage or flatAmountPaise`);
          }
        });
      }
      break;

    default:
      errors.push(`Unknown commission type: ${rule.type}`);
  }

  if (rule.effectiveFrom && rule.effectiveTo) {
    if (rule.effectiveFrom >= rule.effectiveTo) {
      errors.push('effectiveFrom must be before effectiveTo');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
