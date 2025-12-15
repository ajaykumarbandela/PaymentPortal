import { Request, Response, NextFunction } from 'express';
/**
 * Enhanced Audit Logger
 * Comprehensive audit trail for all sensitive operations
 */
export declare enum AuditAction {
    REFUND_ISSUED = "refund_issued",
    REFUND_APPROVED = "refund_approved",
    REFUND_REJECTED = "refund_rejected",
    PAYMENT_CREATED = "payment_created",
    PAYMENT_UPDATED = "payment_updated",
    PAYMENT_METHOD_UPDATED = "payment_method_updated",
    PAYMENT_CAPTURED = "payment_captured",
    PAYMENT_FAILED = "payment_failed",
    SETTLEMENT_CREATED = "settlement_created",
    SETTLEMENT_UPDATED = "settlement_updated",
    SETTLEMENT_APPROVED = "settlement_approved",
    SETTLEMENT_PROCESSED = "settlement_processed",
    PAYOUT_CREATED = "payout_created",
    PAYOUT_APPROVED = "payout_approved",
    PAYOUT_REJECTED = "payout_rejected",
    PAYOUT_PROCESSED = "payout_processed",
    ADMIN_USER_CREATED = "admin_user_created",
    ADMIN_USER_UPDATED = "admin_user_updated",
    ADMIN_USER_DELETED = "admin_user_deleted",
    USER_ROLE_CHANGED = "user_role_changed",
    USER_PERMISSIONS_CHANGED = "user_permissions_changed",
    TAX_RULE_CREATED = "tax_rule_created",
    TAX_RULE_UPDATED = "tax_rule_updated",
    TAX_RULE_DELETED = "tax_rule_deleted",
    COMMISSION_RULE_CREATED = "commission_rule_created",
    COMMISSION_RULE_UPDATED = "commission_rule_updated",
    COMMISSION_RULE_DELETED = "commission_rule_deleted",
    CONFIG_UPDATED = "config_updated",
    API_KEY_CREATED = "api_key_created",
    API_KEY_REVOKED = "api_key_revoked",
    API_KEY_DELETED = "api_key_deleted",
    USER_LOGIN = "user_login",
    USER_LOGOUT = "user_logout",
    USER_LOGIN_FAILED = "user_login_failed",
    PASSWORD_CHANGED = "password_changed",
    PASSWORD_RESET = "password_reset",
    UNAUTHORIZED_ACCESS_ATTEMPT = "unauthorized_access_attempt",
    PERMISSION_DENIED = "permission_denied",
    RATE_LIMIT_EXCEEDED = "rate_limit_exceeded",
    IP_BLOCKED = "ip_blocked",
    DATA_EXPORTED = "data_exported",
    REPORT_GENERATED = "report_generated",
    DISPUTE_CREATED = "dispute_created",
    DISPUTE_UPDATED = "dispute_updated",
    DISPUTE_EVIDENCE_SUBMITTED = "dispute_evidence_submitted"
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
export declare class AuditLogger {
    private static instance;
    private prisma;
    private constructor();
    static getInstance(prisma: any): AuditLogger;
    /**
     * Log an audit event to database
     */
    log(entry: AuditLogEntry): Promise<void>;
    /**
     * Log refund issued
     */
    logRefundIssued(req: Request, refundId: string, details: any): Promise<void>;
    /**
     * Log payment method updated
     */
    logPaymentMethodUpdated(req: Request, paymentId: string, oldMethod: string, newMethod: string): Promise<void>;
    /**
     * Log admin user created
     */
    logAdminUserCreated(req: Request, userId: string, userData: any): Promise<void>;
    /**
     * Log tax rule changes
     */
    logTaxRuleChange(req: Request, ruleId: string, oldRule: any, newRule: any): Promise<void>;
    /**
     * Log commission rule changes
     */
    logCommissionRuleChange(req: Request, ruleId: string, oldRule: any, newRule: any): Promise<void>;
    /**
     * Log unauthorized access attempt
     */
    logUnauthorizedAccess(req: Request, reason: string): Promise<void>;
    /**
     * Log settlement edit
     */
    logSettlementEdit(req: Request, settlementId: string, oldData: any, newData: any): Promise<void>;
    /**
     * Calculate changes between old and new values
     */
    private calculateChanges;
    /**
     * Query audit logs (for admin interface)
     */
    queryLogs(filters: {
        userId?: string;
        action?: AuditAction;
        resource?: string;
        startDate?: Date;
        endDate?: Date;
        page?: number;
        limit?: number;
    }): Promise<{
        logs: any;
        pagination: {
            page: number;
            limit: number;
            total: any;
            totalPages: number;
        };
    }>;
}
/**
 * Middleware to automatically log sensitive operations
 */
export declare function auditSensitiveOperation(action: AuditAction): (req: Request, res: Response, next: NextFunction) => Promise<void>;
export default AuditLogger;
//# sourceMappingURL=audit-logger-enhanced.d.ts.map