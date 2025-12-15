"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuditLogger = exports.AuditAction = void 0;
exports.auditSensitiveOperation = auditSensitiveOperation;
// TODO: Uncomment when Prisma is properly set up
// import { PrismaClient } from '@prisma/client';
const logger_1 = require("../utils/logger");
/**
 * Enhanced Audit Logger
 * Comprehensive audit trail for all sensitive operations
 */
var AuditAction;
(function (AuditAction) {
    // Refund actions
    AuditAction["REFUND_ISSUED"] = "refund_issued";
    AuditAction["REFUND_APPROVED"] = "refund_approved";
    AuditAction["REFUND_REJECTED"] = "refund_rejected";
    // Payment actions
    AuditAction["PAYMENT_CREATED"] = "payment_created";
    AuditAction["PAYMENT_UPDATED"] = "payment_updated";
    AuditAction["PAYMENT_METHOD_UPDATED"] = "payment_method_updated";
    AuditAction["PAYMENT_CAPTURED"] = "payment_captured";
    AuditAction["PAYMENT_FAILED"] = "payment_failed";
    // Settlement actions
    AuditAction["SETTLEMENT_CREATED"] = "settlement_created";
    AuditAction["SETTLEMENT_UPDATED"] = "settlement_updated";
    AuditAction["SETTLEMENT_APPROVED"] = "settlement_approved";
    AuditAction["SETTLEMENT_PROCESSED"] = "settlement_processed";
    // Payout actions
    AuditAction["PAYOUT_CREATED"] = "payout_created";
    AuditAction["PAYOUT_APPROVED"] = "payout_approved";
    AuditAction["PAYOUT_REJECTED"] = "payout_rejected";
    AuditAction["PAYOUT_PROCESSED"] = "payout_processed";
    // User management
    AuditAction["ADMIN_USER_CREATED"] = "admin_user_created";
    AuditAction["ADMIN_USER_UPDATED"] = "admin_user_updated";
    AuditAction["ADMIN_USER_DELETED"] = "admin_user_deleted";
    AuditAction["USER_ROLE_CHANGED"] = "user_role_changed";
    AuditAction["USER_PERMISSIONS_CHANGED"] = "user_permissions_changed";
    // Configuration changes
    AuditAction["TAX_RULE_CREATED"] = "tax_rule_created";
    AuditAction["TAX_RULE_UPDATED"] = "tax_rule_updated";
    AuditAction["TAX_RULE_DELETED"] = "tax_rule_deleted";
    AuditAction["COMMISSION_RULE_CREATED"] = "commission_rule_created";
    AuditAction["COMMISSION_RULE_UPDATED"] = "commission_rule_updated";
    AuditAction["COMMISSION_RULE_DELETED"] = "commission_rule_deleted";
    AuditAction["CONFIG_UPDATED"] = "config_updated";
    // API Key management
    AuditAction["API_KEY_CREATED"] = "api_key_created";
    AuditAction["API_KEY_REVOKED"] = "api_key_revoked";
    AuditAction["API_KEY_DELETED"] = "api_key_deleted";
    // Authentication
    AuditAction["USER_LOGIN"] = "user_login";
    AuditAction["USER_LOGOUT"] = "user_logout";
    AuditAction["USER_LOGIN_FAILED"] = "user_login_failed";
    AuditAction["PASSWORD_CHANGED"] = "password_changed";
    AuditAction["PASSWORD_RESET"] = "password_reset";
    // Security events
    AuditAction["UNAUTHORIZED_ACCESS_ATTEMPT"] = "unauthorized_access_attempt";
    AuditAction["PERMISSION_DENIED"] = "permission_denied";
    AuditAction["RATE_LIMIT_EXCEEDED"] = "rate_limit_exceeded";
    AuditAction["IP_BLOCKED"] = "ip_blocked";
    // Data export
    AuditAction["DATA_EXPORTED"] = "data_exported";
    AuditAction["REPORT_GENERATED"] = "report_generated";
    // Dispute actions
    AuditAction["DISPUTE_CREATED"] = "dispute_created";
    AuditAction["DISPUTE_UPDATED"] = "dispute_updated";
    AuditAction["DISPUTE_EVIDENCE_SUBMITTED"] = "dispute_evidence_submitted";
})(AuditAction || (exports.AuditAction = AuditAction = {}));
class AuditLogger {
    static instance;
    prisma; // PrismaClient
    constructor(prisma) {
        this.prisma = prisma;
    }
    static getInstance(prisma) {
        if (!AuditLogger.instance) {
            AuditLogger.instance = new AuditLogger(prisma);
        }
        return AuditLogger.instance;
    }
    /**
     * Log an audit event to database
     */
    async log(entry) {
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
            logger_1.logger.info('Audit log entry', {
                action: entry.action,
                userId: entry.userId,
                resource: entry.resource,
                resourceId: entry.resourceId,
                success: entry.success,
                correlationId: entry.correlationId,
            });
        }
        catch (error) {
            logger_1.logger.error('Failed to write audit log', {
                error,
                entry,
            });
        }
    }
    /**
     * Log refund issued
     */
    async logRefundIssued(req, refundId, details) {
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
            correlationId: req.headers['x-correlation-id'],
        });
    }
    /**
     * Log payment method updated
     */
    async logPaymentMethodUpdated(req, paymentId, oldMethod, newMethod) {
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
            correlationId: req.headers['x-correlation-id'],
        });
    }
    /**
     * Log admin user created
     */
    async logAdminUserCreated(req, userId, userData) {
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
            correlationId: req.headers['x-correlation-id'],
        });
    }
    /**
     * Log tax rule changes
     */
    async logTaxRuleChange(req, ruleId, oldRule, newRule) {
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
            correlationId: req.headers['x-correlation-id'],
        });
    }
    /**
     * Log commission rule changes
     */
    async logCommissionRuleChange(req, ruleId, oldRule, newRule) {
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
            correlationId: req.headers['x-correlation-id'],
        });
    }
    /**
     * Log unauthorized access attempt
     */
    async logUnauthorizedAccess(req, reason) {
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
            correlationId: req.headers['x-correlation-id'],
        });
    }
    /**
     * Log settlement edit
     */
    async logSettlementEdit(req, settlementId, oldData, newData) {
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
            correlationId: req.headers['x-correlation-id'],
        });
    }
    /**
     * Calculate changes between old and new values
     */
    calculateChanges(oldValue, newValue) {
        const changes = {};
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
    async queryLogs(filters) {
        const where = {};
        if (filters.userId)
            where.userId = filters.userId;
        if (filters.action)
            where.action = filters.action;
        if (filters.resource)
            where.resource = filters.resource;
        if (filters.startDate || filters.endDate) {
            where.createdAt = {};
            if (filters.startDate)
                where.createdAt.gte = filters.startDate;
            if (filters.endDate)
                where.createdAt.lte = filters.endDate;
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
exports.AuditLogger = AuditLogger;
/**
 * Middleware to automatically log sensitive operations
 */
function auditSensitiveOperation(action) {
    return async (req, res, next) => {
        // Capture original response send
        const originalSend = res.send;
        res.send = function (body) {
            // Log after response is sent
            setImmediate(async () => {
                // TODO: Initialize Prisma client properly
                // const prisma = new PrismaClient();
                // const auditLogger = AuditLogger.getInstance(prisma);
                logger_1.logger.info('Audit log', {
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
                    correlationId: req.headers['x-correlation-id'],
                });
            });
            return originalSend.call(this, body);
        };
        next();
    };
}
exports.default = AuditLogger;
//# sourceMappingURL=audit-logger-enhanced.js.map