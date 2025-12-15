import Razorpay from 'razorpay';
import { logger } from '@extrahand/shared';

export class RazorpayGateway {
  private razorpay: Razorpay;

  constructor() {
    this.razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID!,
      key_secret: process.env.RAZORPAY_KEY_SECRET!,
    });
  }

  async createRefund(paymentId: string, amountPaise?: number, notes?: any) {
    try {
      const refund = await this.razorpay.payments.refund(paymentId, {
        amount: amountPaise,
        notes,
      });
      logger.info('Razorpay refund created', { refundId: refund.id });
      return refund;
    } catch (error: any) {
      logger.error('Failed to create refund', { error: error.message });
      throw error;
    }
  }

  async fetchRefund(refundId: string) {
    try {
      return await this.razorpay.refunds.fetch(refundId);
    } catch (error: any) {
      logger.error('Failed to fetch refund', { error: error.message });
      throw error;
    }
  }
}
