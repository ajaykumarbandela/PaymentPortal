import { Request, Response, NextFunction } from 'express';
import { ConflictError } from './error-handler';
import { logger } from '../utils/logger';

interface IdempotencyStore {
  get(key: string): Promise<any | null>;
  set(key: string, value: any, ttlSeconds: number): Promise<void>;
}

// Simple in-memory store (replace with Redis in production)
class MemoryIdempotencyStore implements IdempotencyStore {
  private store = new Map<string, { value: any; expiresAt: number }>();

  async get(key: string): Promise<any | null> {
    const entry = this.store.get(key);
    if (!entry) return null;
    
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    
    return entry.value;
  }

  async set(key: string, value: any, ttlSeconds: number): Promise<void> {
    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
  }
}

const store = new MemoryIdempotencyStore();

export const idempotencyMiddleware = (ttlSeconds = 86400) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    // Only apply to POST, PUT, PATCH requests
    if (!['POST', 'PUT', 'PATCH'].includes(req.method)) {
      return next();
    }

    const idempotencyKey = req.headers['idempotency-key'] as string;
    
    if (!idempotencyKey) {
      return next();
    }

    const correlationId = req.headers['x-correlation-id'] as string;

    try {
      const cachedResponse = await store.get(idempotencyKey);
      
      if (cachedResponse) {
        logger.info('Idempotency key found, returning cached response', {
          correlationId,
          idempotencyKey,
        });

        return res.status(cachedResponse.statusCode).json(cachedResponse.body);
      }

      // Store the original json method
      const originalJson = res.json.bind(res);

      // Override json method to cache response
      res.json = function (body: any) {
        store.set(idempotencyKey, {
          statusCode: res.statusCode,
          body,
        }, ttlSeconds).catch(err => {
          logger.error('Failed to store idempotency key', {
            correlationId,
            idempotencyKey,
            error: err.message,
          });
        });

        return originalJson(body);
      };

      next();
    } catch (error: any) {
      logger.error('Idempotency middleware error', {
        correlationId,
        idempotencyKey,
        error: error.message,
      });
      next(error);
    }
  };
};
