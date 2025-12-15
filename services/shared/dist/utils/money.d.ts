/**
 * Money calculation utilities
 * ALL amounts are in paise (smallest currency unit)
 */
export declare class MoneyUtils {
    /**
     * Convert rupees to paise
     */
    static rupeesToPaise(rupees: number): number;
    /**
     * Convert paise to rupees
     */
    static paiseToRupees(paise: number): number;
    /**
     * Calculate Razorpay fee (2% + GST 18%)
     */
    static calculateRazorpayFee(amountPaise: number): {
        razorpayFeePaise: number;
        gstPaise: number;
        totalFeePaise: number;
    };
    /**
     * Calculate GST breakdown (CGST + SGST or IGST)
     */
    static calculateGstBreakdown(amountPaise: number, gstRate: number, isInterState: boolean): {
        cgstPaise: number;
        sgstPaise: number;
        igstPaise: number;
        totalGstPaise: number;
    };
    /**
     * Calculate net settlement amount
     */
    static calculateNetSettlement(grossAmountPaise: number, feePaise: number, taxPaise: number): number;
    /**
     * Prorate refund fees
     */
    static prorateRefundFee(originalAmountPaise: number, refundAmountPaise: number, originalFeePaise: number): number;
    /**
     * Format paise as rupees string
     */
    static formatRupees(paise: number): string;
    /**
     * Validate amount is positive
     */
    static validateAmount(amountPaise: number): void;
}
//# sourceMappingURL=money.d.ts.map