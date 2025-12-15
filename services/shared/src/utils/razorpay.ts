import crypto from 'crypto';

/**
 * Razorpay utility functions (gateway-adapter library)
 */

export class RazorpayUtils {
  /**
   * Verify Razorpay webhook signature
   */
  static verifyWebhookSignature(
    body: string,
    signature: string,
    secret: string
  ): boolean {
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(body)
      .digest('hex');

    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature)
    );
  }

  /**
   * Verify Razorpay payment signature
   */
  static verifyPaymentSignature(
    orderId: string,
    paymentId: string,
    signature: string,
    secret: string
  ): boolean {
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature)
    );
  }

  /**
   * Generate Razorpay order ID (for testing)
   */
  static generateOrderId(): string {
    return `order_${crypto.randomBytes(14).toString('hex')}`;
  }

  /**
   * Generate Razorpay payment ID (for testing)
   */
  static generatePaymentId(): string {
    return `pay_${crypto.randomBytes(14).toString('hex')}`;
  }

  /**
   * Generate Razorpay refund ID (for testing)
   */
  static generateRefundId(): string {
    return `rfnd_${crypto.randomBytes(14).toString('hex')}`;
  }
}
