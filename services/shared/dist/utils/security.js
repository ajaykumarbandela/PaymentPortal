"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.webhookLimiter = exports.publicEndpointLimiter = void 0;
exports.isIPInRange = isIPInRange;
exports.razorpayIPWhitelist = razorpayIPWhitelist;
exports.customIPWhitelist = customIPWhitelist;
exports.verifyRazorpayWebhookSignature = verifyRazorpayWebhookSignature;
exports.verifyWebhookSignature = verifyWebhookSignature;
exports.maskPII = maskPII;
exports.sanitizeForLogging = sanitizeForLogging;
exports.encrypt = encrypt;
exports.decrypt = decrypt;
exports.hashData = hashData;
exports.createRateLimiter = createRateLimiter;
exports.sanitizeInput = sanitizeInput;
exports.sanitizeObject = sanitizeObject;
exports.addSecurityHeaders = addSecurityHeaders;
exports.generateCSRFToken = generateCSRFToken;
exports.verifyCSRFToken = verifyCSRFToken;
const crypto_1 = __importDefault(require("crypto"));
const logger_1 = require("./logger");
/**
 * Security Utilities for Payment Portal
 * Includes IP allowlisting, encryption, PII handling, and webhook signature verification
 */
// ===========================
// IP Allowlisting
// ===========================
/**
 * Razorpay webhook IP ranges (official)
 * Update these from: https://razorpay.com/docs/webhooks/#webhook-ips
 */
const RAZORPAY_IP_RANGES = [
    '3.6.127.0/25', // Razorpay production
    '13.127.81.0/25', // Razorpay production
    '52.66.218.0/25', // Razorpay production
    '13.234.71.0/25', // Razorpay production
    '13.126.105.0/25', // Razorpay production
];
/**
 * Check if IP is in CIDR range
 */
function isIPInRange(ip, cidr) {
    const [range, bits] = cidr.split('/');
    const mask = ~(2 ** (32 - parseInt(bits)) - 1);
    return (ip2int(ip) & mask) === (ip2int(range) & mask);
}
function ip2int(ip) {
    return ip.split('.').reduce((int, oct) => (int << 8) + parseInt(oct, 10), 0) >>> 0;
}
/**
 * Middleware: IP Allowlist for Razorpay Webhooks
 */
function razorpayIPWhitelist(req, res, next) {
    const clientIP = req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
        req.connection.remoteAddress ||
        req.ip ||
        'unknown';
    logger_1.logger.info('Webhook request received', { clientIP, path: req.path });
    // Check if IP is in allowed ranges
    const isAllowed = RAZORPAY_IP_RANGES.some(range => isIPInRange(clientIP, range));
    if (!isAllowed) {
        logger_1.logger.warn('Webhook request from unauthorized IP', {
            clientIP,
            allowedRanges: RAZORPAY_IP_RANGES,
            path: req.path,
        });
        return res.status(403).json({
            success: false,
            error: 'Forbidden',
            message: 'IP not authorized',
        });
    }
    logger_1.logger.info('Webhook IP whitelist check passed', { clientIP });
    next();
}
/**
 * Custom IP Whitelist Middleware
 */
function customIPWhitelist(allowedIPs) {
    return (req, res, next) => {
        const clientIP = req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
            req.connection.remoteAddress ||
            req.ip ||
            'unknown';
        if (!allowedIPs.includes(clientIP)) {
            logger_1.logger.warn('Request from unauthorized IP', {
                clientIP,
                allowedIPs,
                path: req.path,
            });
            return res.status(403).json({
                success: false,
                error: 'Forbidden',
                message: 'IP not authorized',
            });
        }
        next();
    };
}
// ===========================
// Webhook Signature Verification
// ===========================
/**
 * Enhanced Razorpay Webhook Signature Verification
 */
function verifyRazorpayWebhookSignature(payload, signature, secret) {
    try {
        const expectedSignature = crypto_1.default
            .createHmac('sha256', secret)
            .update(payload)
            .digest('hex');
        // Constant-time comparison to prevent timing attacks
        return crypto_1.default.timingSafeEqual(Buffer.from(signature, 'utf8'), Buffer.from(expectedSignature, 'utf8'));
    }
    catch (error) {
        logger_1.logger.error('Error verifying webhook signature', { error });
        return false;
    }
}
/**
 * Middleware: Verify Razorpay Webhook Signature
 */
function verifyWebhookSignature(req, res, next) {
    const signature = req.headers['x-razorpay-signature'];
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || '';
    if (!signature) {
        logger_1.logger.warn('Webhook request without signature');
        return res.status(400).json({
            success: false,
            error: 'Bad Request',
            message: 'Missing webhook signature',
        });
    }
    // Get raw body (must be parsed as raw text/buffer before JSON middleware)
    const payload = JSON.stringify(req.body);
    const isValid = verifyRazorpayWebhookSignature(payload, signature, webhookSecret);
    if (!isValid) {
        logger_1.logger.warn('Invalid webhook signature', {
            signature,
            path: req.path,
        });
        return res.status(401).json({
            success: false,
            error: 'Unauthorized',
            message: 'Invalid webhook signature',
        });
    }
    logger_1.logger.info('Webhook signature verified successfully');
    next();
}
// ===========================
// PII Handling & Data Sanitization
// ===========================
/**
 * PII fields that should be masked/encrypted
 */
const PII_FIELDS = [
    'email',
    'phone',
    'mobile',
    'phoneNumber',
    'address',
    'ssn',
    'aadhaar',
    'pan',
    'creditCard',
    'cardNumber',
    'cvv',
    'accountNumber',
    'ifsc',
    'bankAccount',
    'dob',
    'dateOfBirth',
];
/**
 * Mask PII data for logging
 */
function maskPII(data, fieldsToMask = PII_FIELDS) {
    if (!data || typeof data !== 'object')
        return data;
    if (Array.isArray(data)) {
        return data.map(item => maskPII(item, fieldsToMask));
    }
    const masked = {};
    for (const [key, value] of Object.entries(data)) {
        if (fieldsToMask.includes(key.toLowerCase())) {
            masked[key] = maskString(String(value));
        }
        else if (typeof value === 'object') {
            masked[key] = maskPII(value, fieldsToMask);
        }
        else {
            masked[key] = value;
        }
    }
    return masked;
}
/**
 * Mask a string (show first 2 and last 2 characters)
 */
function maskString(str) {
    if (str.length <= 4)
        return '***';
    return str.substring(0, 2) + '*'.repeat(str.length - 4) + str.substring(str.length - 2);
}
/**
 * Remove PII from logs
 */
function sanitizeForLogging(data) {
    return maskPII(data);
}
// ===========================
// Encryption/Decryption
// ===========================
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || crypto_1.default.randomBytes(32);
const ALGORITHM = 'aes-256-gcm';
/**
 * Encrypt sensitive data
 */
function encrypt(text) {
    try {
        const iv = crypto_1.default.randomBytes(16);
        const cipher = crypto_1.default.createCipheriv(ALGORITHM, Buffer.from(ENCRYPTION_KEY), iv);
        let encrypted = cipher.update(text, 'utf8', 'hex');
        encrypted += cipher.final('hex');
        const authTag = cipher.getAuthTag();
        // Return: iv:encrypted:authTag
        return `${iv.toString('hex')}:${encrypted}:${authTag.toString('hex')}`;
    }
    catch (error) {
        logger_1.logger.error('Encryption error', { error });
        throw new Error('Encryption failed');
    }
}
/**
 * Decrypt sensitive data
 */
function decrypt(encryptedText) {
    try {
        const parts = encryptedText.split(':');
        if (parts.length !== 3) {
            throw new Error('Invalid encrypted format');
        }
        const [ivHex, encrypted, authTagHex] = parts;
        const iv = Buffer.from(ivHex, 'hex');
        const authTag = Buffer.from(authTagHex, 'hex');
        const decipher = crypto_1.default.createDecipheriv(ALGORITHM, Buffer.from(ENCRYPTION_KEY), iv);
        decipher.setAuthTag(authTag);
        let decrypted = decipher.update(encrypted, 'hex', 'utf8');
        decrypted += decipher.final('utf8');
        return decrypted;
    }
    catch (error) {
        logger_1.logger.error('Decryption error', { error });
        throw new Error('Decryption failed');
    }
}
/**
 * Hash sensitive data (one-way)
 */
function hashData(data) {
    return crypto_1.default.createHash('sha256').update(data).digest('hex');
}
const rateLimitStore = new Map();
/**
 * Advanced Rate Limiting with Redis fallback
 */
function createRateLimiter(config) {
    return async (req, res, next) => {
        const key = `${req.ip}:${req.path}`;
        const now = Date.now();
        let limiterData = rateLimitStore.get(key);
        if (!limiterData || now > limiterData.resetTime) {
            limiterData = {
                count: 0,
                resetTime: now + config.windowMs,
            };
            rateLimitStore.set(key, limiterData);
        }
        limiterData.count++;
        if (limiterData.count > config.maxRequests) {
            logger_1.logger.warn('Rate limit exceeded', {
                ip: req.ip,
                path: req.path,
                count: limiterData.count,
                limit: config.maxRequests,
            });
            return res.status(429).json({
                success: false,
                error: 'Too Many Requests',
                message: config.message || 'Rate limit exceeded',
                retryAfter: Math.ceil((limiterData.resetTime - now) / 1000),
            });
        }
        // Set rate limit headers
        res.setHeader('X-RateLimit-Limit', config.maxRequests.toString());
        res.setHeader('X-RateLimit-Remaining', (config.maxRequests - limiterData.count).toString());
        res.setHeader('X-RateLimit-Reset', new Date(limiterData.resetTime).toISOString());
        next();
    };
}
// Public endpoint rate limits (stricter)
exports.publicEndpointLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: 100,
    message: 'Too many requests from this IP, please try again later',
});
// Webhook endpoint rate limit (very strict)
exports.webhookLimiter = createRateLimiter({
    windowMs: 60 * 1000, // 1 minute
    maxRequests: 60, // Max 1 webhook per second
    message: 'Webhook rate limit exceeded',
});
// ===========================
// Input Validation & Sanitization
// ===========================
/**
 * Sanitize user input to prevent XSS
 */
function sanitizeInput(input) {
    return input
        .replace(/[<>]/g, '')
        .replace(/javascript:/gi, '')
        .replace(/on\w+\s*=/gi, '')
        .trim();
}
/**
 * Validate and sanitize object
 */
function sanitizeObject(obj) {
    if (typeof obj !== 'object' || obj === null) {
        return typeof obj === 'string' ? sanitizeInput(obj) : obj;
    }
    if (Array.isArray(obj)) {
        return obj.map(sanitizeObject);
    }
    const sanitized = {};
    for (const [key, value] of Object.entries(obj)) {
        sanitized[key] = sanitizeObject(value);
    }
    return sanitized;
}
// ===========================
// Security Headers
// ===========================
/**
 * Add security headers to response
 */
function addSecurityHeaders(req, res, next) {
    // HSTS
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
    // CSP
    res.setHeader('Content-Security-Policy', "default-src 'self'");
    // XSS Protection
    res.setHeader('X-XSS-Protection', '1; mode=block');
    // Content Type Options
    res.setHeader('X-Content-Type-Options', 'nosniff');
    // Frame Options
    res.setHeader('X-Frame-Options', 'DENY');
    // Referrer Policy
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    // Permissions Policy
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
    next();
}
/**
 * Generate CSRF Token
 */
function generateCSRFToken() {
    return crypto_1.default.randomBytes(32).toString('hex');
}
/**
 * Verify CSRF Token
 */
function verifyCSRFToken(token, expectedToken) {
    return crypto_1.default.timingSafeEqual(Buffer.from(token, 'utf8'), Buffer.from(expectedToken, 'utf8'));
}
exports.default = {
    // IP Allowlisting
    razorpayIPWhitelist,
    customIPWhitelist,
    isIPInRange,
    // Webhook Security
    verifyRazorpayWebhookSignature,
    verifyWebhookSignature,
    // PII Handling
    maskPII,
    sanitizeForLogging,
    // Encryption
    encrypt,
    decrypt,
    hashData,
    // Rate Limiting
    createRateLimiter,
    publicEndpointLimiter: exports.publicEndpointLimiter,
    webhookLimiter: exports.webhookLimiter,
    // Input Sanitization
    sanitizeInput,
    sanitizeObject,
    // Security Headers
    addSecurityHeaders,
    // CSRF Protection
    generateCSRFToken,
    verifyCSRFToken,
};
//# sourceMappingURL=security.js.map