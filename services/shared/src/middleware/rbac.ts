import { Request, Response, NextFunction } from 'express';
import { JWTService } from '../utils/jwt.service';
import { UserRole, Permission, AuthenticatedUser } from '../types/auth.types';
import { logger } from '../utils/logger';

// Extend Express Request to include user
declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

/**
 * RBAC Middleware - Role-Based Access Control
 * Enforces role and permission-based access to routes
 */

/**
 * Require specific role(s)
 */
export function requireRole(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      logger.warn('Unauthorized access attempt - no user in request');
      return res.status(401).json({
        success: false,
        error: 'Unauthorized',
        message: 'Authentication required',
      });
    }

    const hasRole = JWTService.hasRole(req.user.role, roles);
    
    if (!hasRole) {
      logger.warn('Forbidden access attempt', {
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

    logger.debug('Role check passed', {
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
export function requireAnyPermission(...permissions: Permission[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized',
        message: 'Authentication required',
      });
    }

    const hasPermission = JWTService.hasAnyPermission(req.user.permissions || [], permissions);
    
    if (!hasPermission) {
      logger.warn('Forbidden access attempt - missing permissions', {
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
export function requireAllPermissions(...permissions: Permission[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized',
        message: 'Authentication required',
      });
    }

    const hasAllPermissions = JWTService.hasAllPermissions(req.user.permissions || [], permissions);
    
    if (!hasAllPermissions) {
      logger.warn('Forbidden access attempt - missing required permissions', {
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
export const requireSuperAdmin = requireRole(UserRole.SUPER_ADMIN);

/**
 * Finance role (includes super admin)
 */
export const requireFinance = requireRole(UserRole.SUPER_ADMIN, UserRole.FINANCE);

/**
 * Operations role (includes super admin)
 */
export const requireOperations = requireRole(UserRole.SUPER_ADMIN, UserRole.OPERATIONS);

/**
 * Route guards for sensitive actions
 */

// Refund guards
export const canIssueRefund = requireAnyPermission(Permission.ISSUE_REFUNDS);
export const canApproveRefund = requireAnyPermission(Permission.APPROVE_REFUNDS);

// Settlement guards
export const canEditSettlement = requireAnyPermission(Permission.UPDATE_SETTLEMENTS);
export const canApproveSettlement = requireAnyPermission(Permission.APPROVE_SETTLEMENTS);

// Payout guards
export const canCreatePayout = requireAnyPermission(Permission.CREATE_PAYOUTS);
export const canApprovePayout = requireAnyPermission(Permission.APPROVE_PAYOUTS);

// Configuration guards
export const canUpdateTaxRules = requireAnyPermission(Permission.UPDATE_TAX_RULES);
export const canUpdateCommissionRules = requireAnyPermission(Permission.UPDATE_COMMISSION_RULES);
export const canUpdateConfig = requireAnyPermission(Permission.UPDATE_CONFIG);

// User management guards
export const canCreateUser = requireAnyPermission(Permission.CREATE_USERS);
export const canUpdateUser = requireAnyPermission(Permission.UPDATE_USERS);
export const canDeleteUser = requireAnyPermission(Permission.DELETE_USERS);

// API Key management guards
export const canCreateAPIKey = requireAnyPermission(Permission.CREATE_API_KEYS);
export const canRevokeAPIKey = requireAnyPermission(Permission.REVOKE_API_KEYS);

/**
 * Resource ownership check
 * Ensures user can only access their own resources (unless admin)
 */
export function requireOwnership(userIdGetter: (req: Request) => string) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized',
      });
    }

    // Super admins can access any resource
    if (req.user.role === UserRole.SUPER_ADMIN) {
      return next();
    }

    const resourceUserId = userIdGetter(req);
    
    if (req.user.userId !== resourceUserId) {
      logger.warn('Ownership check failed', {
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
export function requireConditionalPermission(
  condition: (req: Request) => boolean,
  permissionsIfTrue: Permission[],
  permissionsIfFalse: Permission[]
) {
  return (req: Request, res: Response, next: NextFunction) => {
    const permissions = condition(req) ? permissionsIfTrue : permissionsIfFalse;
    return requireAllPermissions(...permissions)(req, res, next);
  };
}

/**
 * Time-based access control
 * Restrict access to specific hours
 */
export function requireBusinessHours(startHour: number = 9, endHour: number = 18) {
  return (req: Request, res: Response, next: NextFunction) => {
    const currentHour = new Date().getHours();
    
    // Super admins bypass time restrictions
    if (req.user?.role === UserRole.SUPER_ADMIN) {
      return next();
    }
    
    if (currentHour < startHour || currentHour >= endHour) {
      logger.warn('Access attempt outside business hours', {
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
export function requireIPWhitelist(allowedIPs: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const clientIP = req.ip || req.connection.remoteAddress || 'unknown';
    
    if (!allowedIPs.includes(clientIP)) {
      logger.warn('IP not whitelisted', {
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
export function rateLimitByRole(limits: Record<UserRole, number>) {
  const requestCounts = new Map<string, { count: number; resetTime: number }>();
  
  return (req: Request, res: Response, next: NextFunction) => {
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
      logger.warn('Rate limit exceeded', {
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

export default {
  requireRole,
  requireAnyPermission,
  requireAllPermissions,
  requireSuperAdmin,
  requireFinance,
  requireOperations,
  canIssueRefund,
  canApproveRefund,
  canEditSettlement,
  canApproveSettlement,
  canCreatePayout,
  canApprovePayout,
  canUpdateTaxRules,
  canUpdateCommissionRules,
  canUpdateConfig,
  canCreateUser,
  canUpdateUser,
  canDeleteUser,
  canCreateAPIKey,
  canRevokeAPIKey,
  requireOwnership,
  requireConditionalPermission,
  requireBusinessHours,
  requireIPWhitelist,
  rateLimitByRole,
};
