import rateLimit from 'express-rate-limit';
import { logger } from '../utils/logger';

/**
 * Create a rate limiter middleware
 * 
 * @param windowMs - Window size in milliseconds
 * @param max - Maximum number of requests per window
 * @param message - Message to send when rate limit is exceeded
 * @returns Rate limiter middleware
 */
export const createRateLimiter = (
  windowMs: number = 15 * 60 * 1000, // 15 minutes
  max: number = 100, // 100 requests
  message: string = 'Too many requests from this IP, please try again later.'
) => {
  return rateLimit({
    windowMs,
    max,
    message,
    standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
    legacyHeaders: false, // Disable the `X-RateLimit-*` headers
    handler: (req, res, next, options) => {
      logger.warn('Rate limit exceeded', {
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

/**
 * Default rate limiter for general API protection
 */
export const defaultRateLimiter = createRateLimiter();

/**
 * Strict rate limiter for sensitive endpoints (login, register, etc.)
 */
export const strictRateLimiter = createRateLimiter(15 * 60 * 1000, 5, 'Too many attempts, please try again later.');

/**
 * Permissive rate limiter for public endpoints
 */
export const permissiveRateLimiter = createRateLimiter(15 * 60 * 1000, 1000, 'Too many requests, please try again later.');