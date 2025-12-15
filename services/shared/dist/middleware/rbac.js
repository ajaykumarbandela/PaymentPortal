"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.canRevokeAPIKey = exports.canCreateAPIKey = exports.canDeleteUser = exports.canUpdateUser = exports.canCreateUser = exports.canUpdateConfig = exports.canUpdateCommissionRules = exports.canUpdateTaxRules = exports.canApprovePayout = exports.canCreatePayout = exports.canApproveSettlement = exports.canEditSettlement = exports.canApproveRefund = exports.canIssueRefund = exports.requireOperations = exports.requireFinance = exports.requireSuperAdmin = void 0;
exports.requireRole = requireRole;
exports.requireAnyPermission = requireAnyPermission;
exports.requireAllPermissions = requireAllPermissions;
exports.requireOwnership = requireOwnership;
exports.requireConditionalPermission = requireConditionalPermission;
exports.requireBusinessHours = requireBusinessHours;
exports.requireIPWhitelist = requireIPWhitelist;
exports.rateLimitByRole = rateLimitByRole;
const jwt_service_1 = require("../utils/jwt.service");
const auth_types_1 = require("../types/auth.types");
const logger_1 = require("../utils/logger");
/**
 * RBAC Middleware - Role-Based Access Control
 * Enforces role and permission-based access to routes
 */
/**
 * Require specific role(s)
 */
function requireRole(...roles) {
    return (req, res, next) => {
        if (!req.user) {
            logger_1.logger.warn('Unauthorized access attempt - no user in request');
            return res.status(401).json({
                success: false,
                error: 'Unauthorized',
                message: 'Authentication required',
            });
        }
        const hasRole = jwt_service_1.JWTService.hasRole(req.user.role, roles);
        if (!hasRole) {
            logger_1.logger.warn('Forbidden access attempt', {
                userId: req.user.userId,
                userRole: req.user.role,
                requiredRoles: roles,
                path: req.path,
                method: req.method,
            });
            return res.status(403).json({
                success: false,
                error: 'Forbidden',
                message: `Access denied. Required role(s): ${roles.join(', ')}`,
            });
        }
        logger_1.logger.debug('Role check passed', {
            userId: req.user.userId,
            role: req.user.role,
        });
        next();
    };
}
/**
 * Require specific permission(s) - ANY
 * User must have at least ONE of the specified permissions
 */
function requireAnyPermission(...permissions) {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                error: 'Unauthorized',
                message: 'Authentication required',
            });
        }
        const hasPermission = jwt_service_1.JWTService.hasAnyPermission(req.user.permissions || [], permissions);
        if (!hasPermission) {
            logger_1.logger.warn('Forbidden access attempt - missing permissions', {
                userId: req.user.userId,
                userPermissions: req.user.permissions,
                requiredPermissions: permissions,
                path: req.path,
                method: req.method,
            });
            return res.status(403).json({
                success: false,
                error: 'Forbidden',
                message: 'Insufficient permissions',
            });
        }
        next();
    };
}
/**
 * Require specific permission(s) - ALL
 * User must have ALL of the specified permissions
 */
function requireAllPermissions(...permissions) {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                error: 'Unauthorized',
                message: 'Authentication required',
            });
        }
        const hasAllPermissions = jwt_service_1.JWTService.hasAllPermissions(req.user.permissions || [], permissions);
        if (!hasAllPermissions) {
            logger_1.logger.warn('Forbidden access attempt - missing required permissions', {
                userId: req.user.userId,
                userPermissions: req.user.permissions,
                requiredPermissions: permissions,
                path: req.path,
                method: req.method,
            });
            return res.status(403).json({
                success: false,
                error: 'Forbidden',
                message: 'Insufficient permissions',
            });
        }
        next();
    };
}
/**
 * Super admin only
 */
exports.requireSuperAdmin = requireRole(auth_types_1.UserRole.SUPER_ADMIN);
/**
 * Finance role (includes super admin)
 */
exports.requireFinance = requireRole(auth_types_1.UserRole.SUPER_ADMIN, auth_types_1.UserRole.FINANCE);
/**
 * Operations role (includes super admin)
 */
exports.requireOperations = requireRole(auth_types_1.UserRole.SUPER_ADMIN, auth_types_1.UserRole.OPERATIONS);
/**
 * Route guards for sensitive actions
 */
// Refund guards
exports.canIssueRefund = requireAnyPermission(auth_types_1.Permission.ISSUE_REFUNDS);
exports.canApproveRefund = requireAnyPermission(auth_types_1.Permission.APPROVE_REFUNDS);
// Settlement guards
exports.canEditSettlement = requireAnyPermission(auth_types_1.Permission.UPDATE_SETTLEMENTS);
exports.canApproveSettlement = requireAnyPermission(auth_types_1.Permission.APPROVE_SETTLEMENTS);
// Payout guards
exports.canCreatePayout = requireAnyPermission(auth_types_1.Permission.CREATE_PAYOUTS);
exports.canApprovePayout = requireAnyPermission(auth_types_1.Permission.APPROVE_PAYOUTS);
// Configuration guards
exports.canUpdateTaxRules = requireAnyPermission(auth_types_1.Permission.UPDATE_TAX_RULES);
exports.canUpdateCommissionRules = requireAnyPermission(auth_types_1.Permission.UPDATE_COMMISSION_RULES);
exports.canUpdateConfig = requireAnyPermission(auth_types_1.Permission.UPDATE_CONFIG);
// User management guards
exports.canCreateUser = requireAnyPermission(auth_types_1.Permission.CREATE_USERS);
exports.canUpdateUser = requireAnyPermission(auth_types_1.Permission.UPDATE_USERS);
exports.canDeleteUser = requireAnyPermission(auth_types_1.Permission.DELETE_USERS);
// API Key management guards
exports.canCreateAPIKey = requireAnyPermission(auth_types_1.Permission.CREATE_API_KEYS);
exports.canRevokeAPIKey = requireAnyPermission(auth_types_1.Permission.REVOKE_API_KEYS);
/**
 * Resource ownership check
 * Ensures user can only access their own resources (unless admin)
 */
function requireOwnership(userIdGetter) {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                error: 'Unauthorized',
            });
        }
        // Super admins can access any resource
        if (req.user.role === auth_types_1.UserRole.SUPER_ADMIN) {
            return next();
        }
        const resourceUserId = userIdGetter(req);
        if (req.user.userId !== resourceUserId) {
            logger_1.logger.warn('Ownership check failed', {
                userId: req.user.userId,
                resourceUserId,
                path: req.path,
            });
            return res.status(403).json({
                success: false,
                error: 'Forbidden',
                message: 'You can only access your own resources',
            });
        }
        next();
    };
}
/**
 * Conditional permission check
 * Applies different permission requirements based on a condition
 */
function requireConditionalPermission(condition, permissionsIfTrue, permissionsIfFalse) {
    return (req, res, next) => {
        const permissions = condition(req) ? permissionsIfTrue : permissionsIfFalse;
        return requireAllPermissions(...permissions)(req, res, next);
    };
}
/**
 * Time-based access control
 * Restrict access to specific hours
 */
function requireBusinessHours(startHour = 9, endHour = 18) {
    return (req, res, next) => {
        const currentHour = new Date().getHours();
        // Super admins bypass time restrictions
        if (req.user?.role === auth_types_1.UserRole.SUPER_ADMIN) {
            return next();
        }
        if (currentHour < startHour || currentHour >= endHour) {
            logger_1.logger.warn('Access attempt outside business hours', {
                userId: req.user?.userId,
                hour: currentHour,
                path: req.path,
            });
            return res.status(403).json({
                success: false,
                error: 'Forbidden',
                message: `Access restricted to business hours (${startHour}:00 - ${endHour}:00)`,
            });
        }
        next();
    };
}
/**
 * IP-based access control (for extra sensitive operations)
 */
function requireIPWhitelist(allowedIPs) {
    return (req, res, next) => {
        const clientIP = req.ip || req.connection.remoteAddress || 'unknown';
        if (!allowedIPs.includes(clientIP)) {
            logger_1.logger.warn('IP not whitelisted', {
                clientIP,
                allowedIPs,
                userId: req.user?.userId,
                path: req.path,
            });
            return res.status(403).json({
                success: false,
                error: 'Forbidden',
                message: 'IP address not authorized',
            });
        }
        next();
    };
}
/**
 * Rate limiting by role
 * Different rate limits for different roles
 */
function rateLimitByRole(limits) {
    const requestCounts = new Map();
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                error: 'Unauthorized',
            });
        }
        const limit = limits[req.user.role] || 100;
        const key = `${req.user.userId}:${req.path}`;
        const now = Date.now();
        const windowMs = 60000; // 1 minute
        let userData = requestCounts.get(key);
        if (!userData || now > userData.resetTime) {
            userData = { count: 0, resetTime: now + windowMs };
            requestCounts.set(key, userData);
        }
        userData.count++;
        if (userData.count > limit) {
            logger_1.logger.warn('Rate limit exceeded', {
                userId: req.user.userId,
                role: req.user.role,
                limit,
                count: userData.count,
            });
            return res.status(429).json({
                success: false,
                error: 'Too Many Requests',
                message: 'Rate limit exceeded',
                retryAfter: Math.ceil((userData.resetTime - now) / 1000),
            });
        }
        res.setHeader('X-RateLimit-Limit', limit.toString());
        res.setHeader('X-RateLimit-Remaining', (limit - userData.count).toString());
        res.setHeader('X-RateLimit-Reset', new Date(userData.resetTime).toISOString());
        next();
    };
}
exports.default = {
    requireRole,
    requireAnyPermission,
    requireAllPermissions,
    requireSuperAdmin: exports.requireSuperAdmin,
    requireFinance: exports.requireFinance,
    requireOperations: exports.requireOperations,
    canIssueRefund: exports.canIssueRefund,
    canApproveRefund: exports.canApproveRefund,
    canEditSettlement: exports.canEditSettlement,
    canApproveSettlement: exports.canApproveSettlement,
    canCreatePayout: exports.canCreatePayout,
    canApprovePayout: exports.canApprovePayout,
    canUpdateTaxRules: exports.canUpdateTaxRules,
    canUpdateCommissionRules: exports.canUpdateCommissionRules,
    canUpdateConfig: exports.canUpdateConfig,
    canCreateUser: exports.canCreateUser,
    canUpdateUser: exports.canUpdateUser,
    canDeleteUser: exports.canDeleteUser,
    canCreateAPIKey: exports.canCreateAPIKey,
    canRevokeAPIKey: exports.canRevokeAPIKey,
    requireOwnership,
    requireConditionalPermission,
    requireBusinessHours,
    requireIPWhitelist,
    rateLimitByRole,
};
//# sourceMappingURL=rbac.js.map