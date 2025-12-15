import { Request, Response, NextFunction } from 'express';
/**
 * Audit Log Middleware
 * Logs all admin actions with user information, IP address, and action details
 */
export declare const auditLogMiddleware: (req: Request, res: Response, next: NextFunction) => void;
/**
 * Specific audit logger for sensitive operations
 */
export declare const auditAction: (action: string, details: any, req: Request) => void;
//# sourceMappingURL=audit-log.d.ts.map