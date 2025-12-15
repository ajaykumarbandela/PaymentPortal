/**
 * Create a rate limiter middleware
 *
 * @param windowMs - Window size in milliseconds
 * @param max - Maximum number of requests per window
 * @param message - Message to send when rate limit is exceeded
 * @returns Rate limiter middleware
 */
export declare const createRateLimiter: (windowMs?: number, // 15 minutes
max?: number, // 100 requests
message?: string) => import("express-rate-limit").RateLimitRequestHandler;
/**
 * Default rate limiter for general API protection
 */
export declare const defaultRateLimiter: import("express-rate-limit").RateLimitRequestHandler;
/**
 * Strict rate limiter for sensitive endpoints (login, register, etc.)
 */
export declare const strictRateLimiter: import("express-rate-limit").RateLimitRequestHandler;
/**
 * Permissive rate limiter for public endpoints
 */
export declare const permissiveRateLimiter: import("express-rate-limit").RateLimitRequestHandler;
//# sourceMappingURL=rate-limit.d.ts.map