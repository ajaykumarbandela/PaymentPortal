import { Request, Response, NextFunction } from 'express';
/**
 * Check if IP is in CIDR range
 */
export declare function isIPInRange(ip: string, cidr: string): boolean;
/**
 * Middleware: IP Allowlist for Razorpay Webhooks
 */
export declare function razorpayIPWhitelist(req: Request, res: Response, next: NextFunction): Response<any, Record<string, any>> | undefined;
/**
 * Custom IP Whitelist Middleware
 */
export declare function customIPWhitelist(allowedIPs: string[]): (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
/**
 * Enhanced Razorpay Webhook Signature Verification
 */
export declare function verifyRazorpayWebhookSignature(payload: string | Buffer, signature: string, secret: string): boolean;
/**
 * Middleware: Verify Razorpay Webhook Signature
 */
export declare function verifyWebhookSignature(req: Request, res: Response, next: NextFunction): Response<any, Record<string, any>> | undefined;
/**
 * Mask PII data for logging
 */
export declare function maskPII(data: any, fieldsToMask?: string[]): any;
/**
 * Remove PII from logs
 */
export declare function sanitizeForLogging(data: any): any;
/**
 * Encrypt sensitive data
 */
export declare function encrypt(text: string): string;
/**
 * Decrypt sensitive data
 */
export declare function decrypt(encryptedText: string): string;
/**
 * Hash sensitive data (one-way)
 */
export declare function hashData(data: string): string;
interface RateLimitConfig {
    windowMs: number;
    maxRequests: number;
    message?: string;
    skipSuccessfulRequests?: boolean;
    skipFailedRequests?: boolean;
}
/**
 * Advanced Rate Limiting with Redis fallback
 */
export declare function createRateLimiter(config: RateLimitConfig): (req: Request, res: Response, next: NextFunction) => Promise<Response<any, Record<string, any>> | undefined>;
export declare const publicEndpointLimiter: (req: Request, res: Response, next: NextFunction) => Promise<Response<any, Record<string, any>> | undefined>;
export declare const webhookLimiter: (req: Request, res: Response, next: NextFunction) => Promise<Response<any, Record<string, any>> | undefined>;
/**
 * Sanitize user input to prevent XSS
 */
export declare function sanitizeInput(input: string): string;
/**
 * Validate and sanitize object
 */
export declare function sanitizeObject(obj: any): any;
/**
 * Add security headers to response
 */
export declare function addSecurityHeaders(req: Request, res: Response, next: NextFunction): void;
/**
 * Generate CSRF Token
 */
export declare function generateCSRFToken(): string;
/**
 * Verify CSRF Token
 */
export declare function verifyCSRFToken(token: string, expectedToken: string): boolean;
declare const _default: {
    razorpayIPWhitelist: typeof razorpayIPWhitelist;
    customIPWhitelist: typeof customIPWhitelist;
    isIPInRange: typeof isIPInRange;
    verifyRazorpayWebhookSignature: typeof verifyRazorpayWebhookSignature;
    verifyWebhookSignature: typeof verifyWebhookSignature;
    maskPII: typeof maskPII;
    sanitizeForLogging: typeof sanitizeForLogging;
    encrypt: typeof encrypt;
    decrypt: typeof decrypt;
    hashData: typeof hashData;
    createRateLimiter: typeof createRateLimiter;
    publicEndpointLimiter: (req: Request, res: Response, next: NextFunction) => Promise<Response<any, Record<string, any>> | undefined>;
    webhookLimiter: (req: Request, res: Response, next: NextFunction) => Promise<Response<any, Record<string, any>> | undefined>;
    sanitizeInput: typeof sanitizeInput;
    sanitizeObject: typeof sanitizeObject;
    addSecurityHeaders: typeof addSecurityHeaders;
    generateCSRFToken: typeof generateCSRFToken;
    verifyCSRFToken: typeof verifyCSRFToken;
};
export default _default;
//# sourceMappingURL=security.d.ts.map