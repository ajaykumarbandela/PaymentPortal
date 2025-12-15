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
export type FeePaymentMethod = 'upi' | 'card' | 'netbanking' | 'wallet' | 'emi' | 'paylater';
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
export declare function bankersRound(value: number): number;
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
export declare function calculateGatewayFee(amountPaise: number, method: FeePaymentMethod, cardType?: CardType, config?: Partial<GatewayFeeConfig>): number;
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
export declare function calculateGstOnFee(feePaise: number): number;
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
export declare function calculatePlatformCommission(amountPaise: number, rule: CommissionRule): number;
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
export declare function prorateForPartialRefund(originalAmountPaise: number, refundAmountPaise: number, originalGatewayFeePaise: number, originalGstPaise: number, originalCommissionPaise: number): {
    refundedGatewayFeePaise: number;
    refundedGstPaise: number;
    refundedCommissionPaise: number;
    totalRefundToCustomerPaise: number;
    netRefundImpactPaise: number;
};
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
export declare function composeFeeBreakdown(payment: {
    amountPaise: number;
    method: FeePaymentMethod;
    cardType?: CardType;
    commissionRule?: CommissionRule;
    gatewayFeeConfig?: Partial<GatewayFeeConfig>;
    productGstPaise?: number;
}): FeeBreakdown;
/**
 * Format paise to rupees for display
 */
export declare function formatPaiseToRupees(paise: number): string;
/**
 * Validate commission rule integrity
 */
export declare function validateCommissionRule(rule: CommissionRule): {
    valid: boolean;
    errors: string[];
};
//# sourceMappingURL=fee-calculator.d.ts.map