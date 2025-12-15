"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.auditAction = exports.auditLogMiddleware = void 0;
const logger_1 = require("../utils/logger");
/**
 * Audit Log Middleware
 * Logs all admin actions with user information, IP address, and action details
 */
const auditLogMiddleware = (req, res, next) => {
    // Skip logging for health checks and static assets
    if (req.path === '/health' || req.path.startsWith('/static/')) {
        return next();
    }
    // Capture request details
    const startTime = Date.now();
    const ipAddress = req.ip || req.connection.remoteAddress || 'unknown';
    const userAgent = req.get('User-Agent') || 'unknown';
    const correlationId = req.headers['x-correlation-id'] || 'unknown';
    // Log the request
    logger_1.logger.info('Incoming request', {
        correlationId,
        method: req.method,
        path: req.path,
        query: req.query,
        userAgent,
        ipAddress,
        userId: req.user?.id || 'anonymous',
        userEmail: req.user?.email || 'anonymous',
        userRole: req.user?.role || 'anonymous',
    });
    // Capture response details
    const originalSend = res.send;
    res.send = function (body) {
        const duration = Date.now() - startTime;
        // Log the response
        logger_1.logger.info('Outgoing response', {
            correlationId,
            method: req.method,
            path: req.path,
            statusCode: res.statusCode,
            durationMs: duration,
            userId: req.user?.id || 'anonymous',
            userEmail: req.user?.email || 'anonymous',
            userRole: req.user?.role || 'anonymous',
            ...(process.env.NODE_ENV === 'development' ? { responseBody: body } : {})
        });
        // Call original send method
        return originalSend.call(this, body);
    };
    next();
};
exports.auditLogMiddleware = auditLogMiddleware;
/**
 * Specific audit logger for sensitive operations
 */
const auditAction = (action, details, req) => {
    const ipAddress = req.ip || req.connection.remoteAddress || 'unknown';
    const correlationId = req.headers['x-correlation-id'] || 'unknown';
    logger_1.logger.info('Audit action', {
        correlationId,
        action,
        details,
        ipAddress,
        userId: req.user?.id || 'anonymous',
        userEmail: req.user?.email || 'anonymous',
        userRole: req.user?.role || 'anonymous',
        timestamp: new Date().toISOString(),
    });
};
exports.auditAction = auditAction;
//# sourceMappingURL=audit-log.js.map