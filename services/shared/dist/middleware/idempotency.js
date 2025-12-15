"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.idempotencyMiddleware = void 0;
const logger_1 = require("../utils/logger");
// Simple in-memory store (replace with Redis in production)
class MemoryIdempotencyStore {
    store = new Map();
    async get(key) {
        const entry = this.store.get(key);
        if (!entry)
            return null;
        if (Date.now() > entry.expiresAt) {
            this.store.delete(key);
            return null;
        }
        return entry.value;
    }
    async set(key, value, ttlSeconds) {
        this.store.set(key, {
            value,
            expiresAt: Date.now() + ttlSeconds * 1000,
        });
    }
}
const store = new MemoryIdempotencyStore();
const idempotencyMiddleware = (ttlSeconds = 86400) => {
    return async (req, res, next) => {
        // Only apply to POST, PUT, PATCH requests
        if (!['POST', 'PUT', 'PATCH'].includes(req.method)) {
            return next();
        }
        const idempotencyKey = req.headers['idempotency-key'];
        if (!idempotencyKey) {
            return next();
        }
        const correlationId = req.headers['x-correlation-id'];
        try {
            const cachedResponse = await store.get(idempotencyKey);
            if (cachedResponse) {
                logger_1.logger.info('Idempotency key found, returning cached response', {
                    correlationId,
                    idempotencyKey,
                });
                return res.status(cachedResponse.statusCode).json(cachedResponse.body);
            }
            // Store the original json method
            const originalJson = res.json.bind(res);
            // Override json method to cache response
            res.json = function (body) {
                store.set(idempotencyKey, {
                    statusCode: res.statusCode,
                    body,
                }, ttlSeconds).catch(err => {
                    logger_1.logger.error('Failed to store idempotency key', {
                        correlationId,
                        idempotencyKey,
                        error: err.message,
                    });
                });
                return originalJson(body);
            };
            next();
        }
        catch (error) {
            logger_1.logger.error('Idempotency middleware error', {
                correlationId,
                idempotencyKey,
                error: error.message,
            });
            next(error);
        }
    };
};
exports.idempotencyMiddleware = idempotencyMiddleware;
//# sourceMappingURL=idempotency.js.map