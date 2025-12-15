"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.permissiveRateLimiter = exports.strictRateLimiter = exports.defaultRateLimiter = exports.createRateLimiter = void 0;
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const logger_1 = require("../utils/logger");
/**
 * Create a rate limiter middleware
 *
 * @param windowMs - Window size in milliseconds
 * @param max - Maximum number of requests per window
 * @param message - Message to send when rate limit is exceeded
 * @returns Rate limiter middleware
 */
const createRateLimiter = (windowMs = 15 * 60 * 1000, // 15 minutes
max = 100, // 100 requests
message = 'Too many requests from this IP, please try again later.') => {
    return (0, express_rate_limit_1.default)({
        windowMs,
        max,
        message,
        standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
        legacyHeaders: false, // Disable the `X-RateLimit-*` headers
        handler: (req, res, next, options) => {
            logger_1.logger.warn('Rate limit exceeded', {
                ip: req.ip,
                url: req.url,
                method: req.method,
                userAgent: req.get('User-Agent'),
            });
            res.status(options.statusCode).send({
                error: 'RateLimitExceeded',
                message: options.message,
                statusCode: options.statusCode,
            });
        },
    });
};
exports.createRateLimiter = createRateLimiter;
/**
 * Default rate limiter for general API protection
 */
exports.defaultRateLimiter = (0, exports.createRateLimiter)();
/**
 * Strict rate limiter for sensitive endpoints (login, register, etc.)
 */
exports.strictRateLimiter = (0, exports.createRateLimiter)(15 * 60 * 1000, 5, 'Too many attempts, please try again later.');
/**
 * Permissive rate limiter for public endpoints
 */
exports.permissiveRateLimiter = (0, exports.createRateLimiter)(15 * 60 * 1000, 1000, 'Too many requests, please try again later.');
//# sourceMappingURL=rate-limit.js.map