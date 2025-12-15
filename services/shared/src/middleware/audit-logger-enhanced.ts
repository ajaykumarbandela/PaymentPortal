import { Request, Response, NextFunction } from 'express';
// TODO: Uncomment when Prisma is properly set up
// import { PrismaClient } from '@prisma/client';
import { logger } from '../utils/logger';

/**
 * Enhanced Audit Logger
 * Comprehensive audit trail for all sensitive operations
 */

export enum AuditAction {
  // Refund actions
  REFUND_ISSUED = 'refund_issued',
  REFUND_APPROVED = 'refund_approved',
  REFUND_REJECTED = 'refund_rejected',
  
  // Payment actions
  PAYMENT_CREATED = 'payment_created',
  PAYMENT_UPDATED = 'payment_updated',
  PAYMENT_METHOD_UPDATED = 'payment_method_updated',
  PAYMENT_CAPTURED = 'payment_captured',
  PAYMENT_FAILED = 'payment_failed',
  
  // Settlement actions
  SETTLEMENT_CREATED = 'settlement_created',
  SETTLEMENT_UPDATED = 'settlement_updated',
  SETTLEMENT_APPROVED = 'settlement_approved',
  SETTLEMENT_PROCESSED = 'settlement_processed',
  
  // Payout actions
  PAYOUT_CREATED = 'payout_created',
  PAYOUT_APPROVED = 'payout_approved',
  PAYOUT_REJECTED = 'payout_rejected',
  PAYOUT_PROCESSED = 'payout_processed',
  
  // User management
  ADMIN_USER_CREATED = 'admin_user_created',
  ADMIN_USER_UPDATED = 'admin_user_updated',
  ADMIN_USER_DELETED = 'admin_user_deleted',
  USER_ROLE_CHANGED = 'user_role_changed',
  USER_PERMISSIONS_CHANGED = 'user_permissions_changed',
  
  // Configuration changes
  TAX_RULE_CREATED = 'tax_rule_created',
  TAX_RULE_UPDATED = 'tax_rule_updated',
  TAX_RULE_DELETED = 'tax_rule_deleted',
  COMMISSION_RULE_CREATED = 'commission_rule_created',
  COMMISSION_RULE_UPDATED = 'commission_rule_updated',
  COMMISSION_RULE_DELETED = 'commission_rule_deleted',
  CONFIG_UPDATED = 'config_updated',
  
  // API Key management
  API_KEY_CREATED = 'api_key_created',
  API_KEY_REVOKED = 'api_key_revoked',
  API_KEY_DELETED = 'api_key_deleted',
  
  // Authentication
  USER_LOGIN = 'user_login',
  USER_LOGOUT = 'user_logout',
  USER_LOGIN_FAILED = 'user_login_failed',
  PASSWORD_CHANGED = 'password_changed',
  PASSWORD_RESET = 'password_reset',
  
  // Security events
  UNAUTHORIZED_ACCESS_ATTEMPT = 'unauthorized_access_attempt',
  PERMISSION_DENIED = 'permission_denied',
  RATE_LIMIT_EXCEEDED = 'rate_limit_exceeded',
  IP_BLOCKED = 'ip_blocked',
  
  // Data export
  DATA_EXPORTED = 'data_exported',
  REPORT_GENERATED = 'report_generated',
  
  // Dispute actions
  DISPUTE_CREATED = 'dispute_created',
  DISPUTE_UPDATED = 'dispute_updated',
  DISPUTE_EVIDENCE_SUBMITTED = 'dispute_evidence_submitted',
}

export interface AuditLogEntry {
  action: AuditAction;
  userId?: string;
  userEmail?: string;
  userRole?: string;
  ipAddress: string;
  userAgent: string;
  resource?: string;
  resourceId?: string;
  changes?: Record<string, any>;
  oldValue?: any;
  newValue?: any;
  metadata?: Record<string, any>;
  success: boolean;
  errorMessage?: string;
  timestamp: Date;
  correlationId?: string;
}

export class AuditLogger {
  private static instance: AuditLogger;
  private prisma: any; // PrismaClient

  private constructor(prisma: any) {
    this.prisma = prisma;
  }

  static getInstance(prisma: any): AuditLogger {
    if (!AuditLogger.instance) {
      AuditLogger.instance = new AuditLogger(prisma);
    }
    return AuditLogger.instance;
  }

  /**
   * Log an audit event to database
   */
  async log(entry: AuditLogEntry): Promise<void> {
    try {
      // Log to database (if audit_logs table exists)
      await this.prisma.auditLog.create({
        data: {
          action: entry.action,
          userId: entry.userId,
          userEmail: entry.userEmail,
          userRole: entry.userRole,
          ipAddress: entry.ipAddress,
          userAgent: entry.userAgent,
          resource: entry.resource,
          resourceId: entry.resourceId,
          changes: entry.changes ? JSON.stringify(entry.changes) : null,
          oldValue: entry.oldValue ? JSON.stringify(entry.oldValue) : null,
          newValue: entry.newValue ? JSON.stringify(entry.newValue) : null,
          metadata: entry.metadata ? JSON.stringify(entry.metadata) : null,
          success: entry.success,
          errorMessage: entry.errorMessage,
          correlationId: entry.correlationId,
          createdAt: entry.timestamp,
        },
      });

      // Also log to structured logger
      logger.info('Audit log entry', {
        action: entry.action,
        userId: entry.userId,
        resource: entry.resource,
        resourceId: entry.resourceId,
        success: entry.success,
        correlationId: entry.correlationId,
      });
    } catch (error) {
      logger.error('Failed to write audit log', {
        error,
        entry,
      });
    }
  }

  /**
   * Log refund issued
   */
  async logRefundIssued(req: Request, refundId: string, details: any): Promise<void> {
    await this.log({
      action: AuditAction.REFUND_ISSUED,
      userId: req.user?.userId,
      userEmail: req.user?.email,
      userRole: req.user?.role,
      ipAddress: req.ip || 'unknown',
      userAgent: req.get('User-Agent') || 'unknown',
      resource: 'refund',
      resourceId: refundId,
      newValue: details,
      success: true,
      timestamp: new Date(),
      correlationId: req.headers['x-correlation-id'] as string,
    });
  }

  /**
   * Log payment method updated
   */
  async logPaymentMethodUpdated(
    req: Request,
    paymentId: string,
    oldMethod: string,
    newMethod: string
  ): Promise<void> {
    await this.log({
      action: AuditAction.PAYMENT_METHOD_UPDATED,
      userId: req.user?.userId,
      userEmail: req.user?.email,
      userRole: req.user?.role,
      ipAddress: req.ip || 'unknown',
      userAgent: req.get('User-Agent') || 'unknown',
      resource: 'payment',
      resourceId: paymentId,
      oldValue: { method: oldMethod },
      newValue: { method: newMethod },
      success: true,
      timestamp: new Date(),
      correlationId: req.headers['x-correlation-id'] as string,
    });
  }

  /**
   * Log admin user created
   */
  async logAdminUserCreated(req: Request, userId: string, userData: any): Promise<void> {
    // Sanitize sensitive data
    const sanitized = { ...userData };
    delete sanitized.password;
    delete sanitized.passwordHash;

    await this.log({
      action: AuditAction.ADMIN_USER_CREATED,
      userId: req.user?.userId,
      userEmail: req.user?.email,
      userRole: req.user?.role,
      ipAddress: req.ip || 'unknown',
      userAgent: req.get('User-Agent') || 'unknown',
      resource: 'user',
      resourceId: userId,
      newValue: sanitized,
      success: true,
      timestamp: new Date(),
      correlationId: req.headers['x-correlation-id'] as string,
    });
  }

  /**
   * Log tax rule changes
   */
  async logTaxRuleChange(
    req: Request,
    ruleId: string,
    oldRule: any,
    newRule: any
  ): Promise<void> {
    await this.log({
      action: AuditAction.TAX_RULE_UPDATED,
      userId: req.user?.userId,
      userEmail: req.user?.email,
      userRole: req.user?.role,
      ipAddress: req.ip || 'unknown',
      userAgent: req.get('User-Agent') || 'unknown',
      resource: 'tax_rule',
      resourceId: ruleId,
      oldValue: oldRule,
      newValue: newRule,
      changes: this.calculateChanges(oldRule, newRule),
      success: true,
      timestamp: new Date(),
      correlationId: req.headers['x-correlation-id'] as string,
    });
  }

  /**
   * Log commission rule changes
   */
  async logCommissionRuleChange(
    req: Request,
    ruleId: string,
    oldRule: any,
    newRule: any
  ): Promise<void> {
    await this.log({
      action: AuditAction.COMMISSION_RULE_UPDATED,
      userId: req.user?.userId,
      userEmail: req.user?.email,
      userRole: req.user?.role,
      ipAddress: req.ip || 'unknown',
      userAgent: req.get('User-Agent') || 'unknown',
      resource: 'commission_rule',
      resourceId: ruleId,
      oldValue: oldRule,
      newValue: newRule,
      changes: this.calculateChanges(oldRule, newRule),
      success: true,
      timestamp: new Date(),
      correlationId: req.headers['x-correlation-id'] as string,
    });
  }

  /**
   * Log unauthorized access attempt
   */
  async logUnauthorizedAccess(req: Request, reason: string): Promise<void> {
    await this.log({
      action: AuditAction.UNAUTHORIZED_ACCESS_ATTEMPT,
      userId: req.user?.userId,
      userEmail: req.user?.email,
      userRole: req.user?.role,
      ipAddress: req.ip || 'unknown',
      userAgent: req.get('User-Agent') || 'unknown',
      resource: req.path,
      success: false,
      errorMessage: reason,
      metadata: {
        method: req.method,
        path: req.path,
        query: req.query,
      },
      timestamp: new Date(),
      correlationId: req.headers['x-correlation-id'] as string,
    });
  }

  /**
   * Log settlement edit
   */
  async logSettlementEdit(
    req: Request,
    settlementId: string,
    oldData: any,
    newData: any
  ): Promise<void> {
    await this.log({
      action: AuditAction.SETTLEMENT_UPDATED,
      userId: req.user?.userId,
      userEmail: req.user?.email,
      userRole: req.user?.role,
      ipAddress: req.ip || 'unknown',
      userAgent: req.get('User-Agent') || 'unknown',
      resource: 'settlement',
      resourceId: settlementId,
      oldValue: oldData,
      newValue: newData,
      changes: this.calculateChanges(oldData, newData),
      success: true,
      timestamp: new Date(),
      correlationId: req.headers['x-correlation-id'] as string,
    });
  }

  /**
   * Calculate changes between old and new values
   */
  private calculateChanges(oldValue: any, newValue: any): Record<string, any> {
    const changes: Record<string, any> = {};

    if (typeof oldValue !== 'object' || typeof newValue !== 'object') {
      return { from: oldValue, to: newValue };
    }

    const allKeys = new Set([...Object.keys(oldValue), ...Object.keys(newValue)]);

    for (const key of allKeys) {
      if (oldValue[key] !== newValue[key]) {
        changes[key] = {
          from: oldValue[key],
          to: newValue[key],
        };
      }
    }

    return changes;
  }

  /**
   * Query audit logs (for admin interface)
   */
  async queryLogs(filters: {
    userId?: string;
    action?: AuditAction;
    resource?: string;
    startDate?: Date;
    endDate?: Date;
    page?: number;
    limit?: number;
  }) {
    const where: any = {};

    if (filters.userId) where.userId = filters.userId;
    if (filters.action) where.action = filters.action;
    if (filters.resource) where.resource = filters.resource;
    if (filters.startDate || filters.endDate) {
      where.createdAt = {};
      if (filters.startDate) where.createdAt.gte = filters.startDate;
      if (filters.endDate) where.createdAt.lte = filters.endDate;
    }

    const page = filters.page || 1;
    const limit = filters.limit || 50;
    const skip = (page - 1) * limit;

    const [logs, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return {
      logs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}

/**
 * Middleware to automatically log sensitive operations
 */
export function auditSensitiveOperation(action: AuditAction) {
  return async (req: Request, res: Response, next: NextFunction) => {
    // Capture original response send
    const originalSend = res.send;
    
    res.send = function (body) {
      // Log after response is sent
      setImmediate(async () => {
        // TODO: Initialize Prisma client properly
        // const prisma = new PrismaClient();
        // const auditLogger = AuditLogger.getInstance(prisma);
        
        logger.info('Audit log', {
          action,
          userId: req.user?.userId,
          userEmail: req.user?.email,
          userRole: req.user?.role,
          ipAddress: req.ip || 'unknown',
          userAgent: req.get('User-Agent') || 'unknown',
          resource: req.path,
          success: res.statusCode >= 200 && res.statusCode < 300,
          errorMessage: res.statusCode >= 400 ? 'Request failed' : undefined,
          metadata: {
            method: req.method,
            statusCode: res.statusCode,
          },
          timestamp: new Date(),
          correlationId: req.headers['x-correlation-id'] as string,
        });
      });

      return originalSend.call(this, body);
    };

    next();
  };
}

export default AuditLogger;
