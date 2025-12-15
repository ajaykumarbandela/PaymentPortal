import { Request, Response, NextFunction } from 'express';
import { UserRole, Permission, AuthenticatedUser } from '../types/auth.types';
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
export declare function requireRole(...roles: UserRole[]): (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
/**
 * Require specific permission(s) - ANY
 * User must have at least ONE of the specified permissions
 */
export declare function requireAnyPermission(...permissions: Permission[]): (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
/**
 * Require specific permission(s) - ALL
 * User must have ALL of the specified permissions
 */
export declare function requireAllPermissions(...permissions: Permission[]): (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
/**
 * Super admin only
 */
export declare const requireSuperAdmin: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
/**
 * Finance role (includes super admin)
 */
export declare const requireFinance: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
/**
 * Operations role (includes super admin)
 */
export declare const requireOperations: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
/**
 * Route guards for sensitive actions
 */
export declare const canIssueRefund: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
export declare const canApproveRefund: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
export declare const canEditSettlement: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
export declare const canApproveSettlement: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
export declare const canCreatePayout: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
export declare const canApprovePayout: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
export declare const canUpdateTaxRules: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
export declare const canUpdateCommissionRules: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
export declare const canUpdateConfig: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
export declare const canCreateUser: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
export declare const canUpdateUser: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
export declare const canDeleteUser: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
export declare const canCreateAPIKey: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
export declare const canRevokeAPIKey: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
/**
 * Resource ownership check
 * Ensures user can only access their own resources (unless admin)
 */
export declare function requireOwnership(userIdGetter: (req: Request) => string): (req: Request, res: Response, next: NextFunction) => void | Response<any, Record<string, any>>;
/**
 * Conditional permission check
 * Applies different permission requirements based on a condition
 */
export declare function requireConditionalPermission(condition: (req: Request) => boolean, permissionsIfTrue: Permission[], permissionsIfFalse: Permission[]): (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
/**
 * Time-based access control
 * Restrict access to specific hours
 */
export declare function requireBusinessHours(startHour?: number, endHour?: number): (req: Request, res: Response, next: NextFunction) => void | Response<any, Record<string, any>>;
/**
 * IP-based access control (for extra sensitive operations)
 */
export declare function requireIPWhitelist(allowedIPs: string[]): (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
/**
 * Rate limiting by role
 * Different rate limits for different roles
 */
export declare function rateLimitByRole(limits: Record<UserRole, number>): (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
declare const _default: {
    requireRole: typeof requireRole;
    requireAnyPermission: typeof requireAnyPermission;
    requireAllPermissions: typeof requireAllPermissions;
    requireSuperAdmin: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
    requireFinance: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
    requireOperations: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
    canIssueRefund: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
    canApproveRefund: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
    canEditSettlement: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
    canApproveSettlement: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
    canCreatePayout: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
    canApprovePayout: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
    canUpdateTaxRules: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
    canUpdateCommissionRules: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
    canUpdateConfig: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
    canCreateUser: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
    canUpdateUser: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
    canDeleteUser: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
    canCreateAPIKey: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
    canRevokeAPIKey: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
    requireOwnership: typeof requireOwnership;
    requireConditionalPermission: typeof requireConditionalPermission;
    requireBusinessHours: typeof requireBusinessHours;
    requireIPWhitelist: typeof requireIPWhitelist;
    rateLimitByRole: typeof rateLimitByRole;
};
export default _default;
//# sourceMappingURL=rbac.d.ts.map