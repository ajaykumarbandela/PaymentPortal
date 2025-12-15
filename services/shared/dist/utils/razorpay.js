"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.RazorpayUtils = void 0;
const crypto_1 = __importDefault(require("crypto"));
/**
 * Razorpay utility functions (gateway-adapter library)
 */
class RazorpayUtils {
    /**
     * Verify Razorpay webhook signature
     */
    static verifyWebhookSignature(body, signature, secret) {
        const expectedSignature = crypto_1.default
            .createHmac('sha256', secret)
            .update(body)
            .digest('hex');
        return crypto_1.default.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature));
    }
    /**
     * Verify Razorpay payment signature
     */
    static verifyPaymentSignature(orderId, paymentId, signature, secret) {
        const expectedSignature = crypto_1.default
            .createHmac('sha256', secret)
            .update(`${orderId}|${paymentId}`)
            .digest('hex');
        return crypto_1.default.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature));
    }
    /**
     * Generate Razorpay order ID (for testing)
     */
    static generateOrderId() {
        return `order_${crypto_1.default.randomBytes(14).toString('hex')}`;
    }
    /**
     * Generate Razorpay payment ID (for testing)
     */
    static generatePaymentId() {
        return `pay_${crypto_1.default.randomBytes(14).toString('hex')}`;
    }
    /**
     * Generate Razorpay refund ID (for testing)
     */
    static generateRefundId() {
        return `rfnd_${crypto_1.default.randomBytes(14).toString('hex')}`;
    }
}
exports.RazorpayUtils = RazorpayUtils;
//# sourceMappingURL=razorpay.js.map