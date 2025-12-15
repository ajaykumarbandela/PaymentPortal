/**
 * Razorpay utility functions (gateway-adapter library)
 */
export declare class RazorpayUtils {
    /**
     * Verify Razorpay webhook signature
     */
    static verifyWebhookSignature(body: string, signature: string, secret: string): boolean;
    /**
     * Verify Razorpay payment signature
     */
    static verifyPaymentSignature(orderId: string, paymentId: string, signature: string, secret: string): boolean;
    /**
     * Generate Razorpay order ID (for testing)
     */
    static generateOrderId(): string;
    /**
     * Generate Razorpay payment ID (for testing)
     */
    static generatePaymentId(): string;
    /**
     * Generate Razorpay refund ID (for testing)
     */
    static generateRefundId(): string;
}
//# sourceMappingURL=razorpay.d.ts.map