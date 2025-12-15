import Razorpay from 'razorpay';
import { logger, RazorpayUtils } from '@extrahand/shared';

export class RazorpayGateway {
  private razorpay: Razorpay;

  constructor() {
    this.razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID!,
      key_secret: process.env.RAZORPAY_KEY_SECRET!,
    });
  }

  /**
   * Create Razorpay order
   */
  async createOrder(amountPaise: number, currency: string, notes?: any) {
    try {
      const order = await this.razorpay.orders.create({
        amount: amountPaise,
        currency,
        notes,
        payment_capture: 1, // Auto-capture
      });

      logger.info('Razorpay order created', { orderId: order.id });

      return order;
    } catch (error: any) {
      logger.error('Failed to create Razorpay order', { error: error.message });
      throw error;
    }
  }

  /**
   * Fetch payment details
   */
  async fetchPayment(paymentId: string) {
    try {
      const payment = await this.razorpay.payments.fetch(paymentId);
      return payment;
    } catch (error: any) {
      logger.error('Failed to fetch payment', { paymentId, error: error.message });
      throw error;
    }
  }

  /**
   * Capture payment (manual capture)
   */
  async capturePayment(paymentId: string, amountPaise: number, currency: string) {
    try {
      const payment = await this.razorpay.payments.capture(
        paymentId,
        amountPaise,
        currency
      );

      logger.info('Payment captured', { paymentId });

      return payment;
    } catch (error: any) {
      logger.error('Failed to capture payment', { paymentId, error: error.message });
      throw error;
    }
  }

  /**
   * Create refund
   */
  async createRefund(paymentId: string, amountPaise?: number, notes?: any) {
    try {
      const refund = await this.razorpay.payments.refund(paymentId, {
        amount: amountPaise,
        notes,
      });

      logger.info('Refund created', { refundId: refund.id, paymentId });

      return refund;
    } catch (error: any) {
      logger.error('Failed to create refund', { paymentId, error: error.message });
      throw error;
    }
  }

  /**
   * Fetch refund details
   */
  async fetchRefund(refundId: string) {
    try {
      const refund = await this.razorpay.refunds.fetch(refundId);
      return refund;
    } catch (error: any) {
      logger.error('Failed to fetch refund', { refundId, error: error.message });
      throw error;
    }
  }

  /**
   * Verify payment signature
   */
  verifyPaymentSignature(
    orderId: string,
    paymentId: string,
    signature: string
  ): boolean {
    return RazorpayUtils.verifyPaymentSignature(
      orderId,
      paymentId,
      signature,
      process.env.RAZORPAY_KEY_SECRET!
    );
  }
}
