import Redis from 'ioredis';
import { logger } from '@extrahand/shared';

const redis = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  password: process.env.REDIS_PASSWORD,
});

const CACHE_TTL = 72 * 60 * 60; // 72 hours in seconds

export class ReportCacheService {
  /**
   * Get cached report
   */
  static async get(key: string): Promise<any | null> {
    try {
      const cached = await redis.get(key);
      if (cached) {
        logger.info('Report cache hit', { key });
        return JSON.parse(cached);
      }
      logger.info('Report cache miss', { key });
      return null;
    } catch (error) {
      logger.error('Error reading from cache', { error, key });
      return null;
    }
  }

  /**
   * Set report in cache
   */
  static async set(key: string, value: any, ttl: number = CACHE_TTL): Promise<void> {
    try {
      await redis.setex(key, ttl, JSON.stringify(value));
      logger.info('Report cached', { key, ttl });
    } catch (error) {
      logger.error('Error writing to cache', { error, key });
    }
  }

  /**
   * Delete cached report
   */
  static async delete(key: string): Promise<void> {
    try {
      await redis.del(key);
      logger.info('Report cache deleted', { key });
    } catch (error) {
      logger.error('Error deleting from cache', { error, key });
    }
  }

  /**
   * Delete reports matching pattern
   */
  static async deletePattern(pattern: string): Promise<void> {
    try {
      const keys = await redis.keys(pattern);
      if (keys.length > 0) {
        await redis.del(...keys);
        logger.info('Report caches deleted', { pattern, count: keys.length });
      }
    } catch (error) {
      logger.error('Error deleting cache pattern', { error, pattern });
    }
  }

  /**
   * Generate cache key
   */
  static generateKey(reportType: string, params: any): string {
    const sortedParams = Object.keys(params)
      .sort()
      .reduce((acc, key) => {
        acc[key] = params[key];
        return acc;
      }, {} as any);
    
    return `report:${reportType}:${JSON.stringify(sortedParams)}`;
  }

  /**
   * Check if cache is available
   */
  static async isAvailable(): Promise<boolean> {
    try {
      await redis.ping();
      return true;
    } catch (error) {
      logger.error('Redis not available', error);
      return false;
    }
  }
}
