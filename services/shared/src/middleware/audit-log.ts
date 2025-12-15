import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';

/**
 * Audit Log Middleware
 * Logs all admin actions with user information, IP address, and action details
 */
export const auditLogMiddleware = (req: Request, res: Response, next: NextFunction) => {
  // Skip logging for health checks and static assets
  if (req.path === '/health' || req.path.startsWith('/static/')) {
    return next();
  }

  // Capture request details
  const startTime = Date.now();
  const ipAddress = req.ip || req.connection.remoteAddress || 'unknown';
  const userAgent = req.get('User-Agent') || 'unknown';
  const correlationId = req.headers['x-correlation-id'] as string || 'unknown';

  // Log the request
  logger.info('Incoming request', {
    correlationId,
    method: req.method,
    path: req.path,
    query: req.query,
    userAgent,
    ipAddress,
    userId: (req as any).user?.id || 'anonymous',
    userEmail: (req as any).user?.email || 'anonymous',
    userRole: (req as any).user?.role || 'anonymous',
  });

  // Capture response details
  const originalSend = res.send;
  res.send = function (this: any, body: any): any {
    const duration = Date.now() - startTime;
    
    // Log the response
    logger.info('Outgoing response', {
      correlationId,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      durationMs: duration,
      userId: (req as any).user?.id || 'anonymous',
      userEmail: (req as any).user?.email || 'anonymous',
      userRole: (req as any).user?.role || 'anonymous',
      ...(process.env.NODE_ENV === 'development' ? { responseBody: body } : {})
    });

    // Call original send method
    return originalSend.call(this, body);
  } as any;

  next();
};

/**
 * Specific audit logger for sensitive operations
 */
export const auditAction = (action: string, details: any, req: Request) => {
  const ipAddress = req.ip || req.connection.remoteAddress || 'unknown';
  const correlationId = req.headers['x-correlation-id'] as string || 'unknown';

  logger.info('Audit action', {
    correlationId,
    action,
    details,
    ipAddress,
    userId: (req as any).user?.id || 'anonymous',
    userEmail: (req as any).user?.email || 'anonymous',
    userRole: (req as any).user?.role || 'anonymous',
    timestamp: new Date().toISOString(),
  });
};