/**
 * Money calculation utilities
 * ALL amounts are in paise (smallest currency unit)
 */

export class MoneyUtils {
  /**
   * Convert rupees to paise
   */
  static rupeesToPaise(rupees: number): number {
    return Math.round(rupees * 100);
  }

  /**
   * Convert paise to rupees
   */
  static paiseToRupees(paise: number): number {
    return paise / 100;
  }

  /**
   * Calculate Razorpay fee (2% + GST 18%)
   */
  static calculateRazorpayFee(amountPaise: number): {
    razorpayFeePaise: number;
    gstPaise: number;
    totalFeePaise: number;
  } {
    const razorpayFeeRate = 0.02; // 2%
    const gstRate = 0.18; // 18%

    const razorpayFeePaise = Math.round(amountPaise * razorpayFeeRate);
    const gstPaise = Math.round(razorpayFeePaise * gstRate);
    const totalFeePaise = razorpayFeePaise + gstPaise;

    return {
      razorpayFeePaise,
      gstPaise,
      totalFeePaise,
    };
  }

  /**
   * Calculate GST breakdown (CGST + SGST or IGST)
   */
  static calculateGstBreakdown(
    amountPaise: number,
    gstRate: number,
    isInterState: boolean
  ): {
    cgstPaise: number;
    sgstPaise: number;
    igstPaise: number;
    totalGstPaise: number;
  } {
    const totalGstPaise = Math.round(amountPaise * gstRate);

    if (isInterState) {
      return {
        cgstPaise: 0,
        sgstPaise: 0,
        igstPaise: totalGstPaise,
        totalGstPaise,
      };
    } else {
      const cgstPaise = Math.round(totalGstPaise / 2);
      const sgstPaise = totalGstPaise - cgstPaise;
      return {
        cgstPaise,
        sgstPaise,
        igstPaise: 0,
        totalGstPaise,
      };
    }
  }

  /**
   * Calculate net settlement amount
   */
  static calculateNetSettlement(
    grossAmountPaise: number,
    feePaise: number,
    taxPaise: number
  ): number {
    return grossAmountPaise - feePaise - taxPaise;
  }

  /**
   * Prorate refund fees
   */
  static prorateRefundFee(
    originalAmountPaise: number,
    refundAmountPaise: number,
    originalFeePaise: number
  ): number {
    if (originalAmountPaise === 0) return 0;
    const proportion = refundAmountPaise / originalAmountPaise;
    return Math.round(originalFeePaise * proportion);
  }

  /**
   * Format paise as rupees string
   */
  static formatRupees(paise: number): string {
    const rupees = this.paiseToRupees(paise);
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
    }).format(rupees);
  }

  /**
   * Validate amount is positive
   */
  static validateAmount(amountPaise: number): void {
    if (!Number.isInteger(amountPaise)) {
      throw new Error('Amount must be an integer (paise)');
    }
    if (amountPaise <= 0) {
      throw new Error('Amount must be positive');
    }
  }
}
