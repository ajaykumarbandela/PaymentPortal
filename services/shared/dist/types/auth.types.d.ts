/**
 * Authentication and Authorization Type Definitions
 */
export declare enum UserRole {
    SUPER_ADMIN = "super_admin",
    FINANCE = "finance",
    OPERATIONS = "operations",
    VIEWER = "viewer"
}
export declare enum Permission {
    VIEW_PAYMENTS = "view_payments",
    CREATE_PAYMENTS = "create_payments",
    UPDATE_PAYMENTS = "update_payments",
    DELETE_PAYMENTS = "delete_payments",
    VIEW_REFUNDS = "view_refunds",
    ISSUE_REFUNDS = "issue_refunds",
    APPROVE_REFUNDS = "approve_refunds",
    VIEW_SETTLEMENTS = "view_settlements",
    CREATE_SETTLEMENTS = "create_settlements",
    UPDATE_SETTLEMENTS = "update_settlements",
    APPROVE_SETTLEMENTS = "approve_settlements",
    VIEW_PAYOUTS = "view_payouts",
    CREATE_PAYOUTS = "create_payouts",
    APPROVE_PAYOUTS = "approve_payouts",
    VIEW_USERS = "view_users",
    CREATE_USERS = "create_users",
    UPDATE_USERS = "update_users",
    DELETE_USERS = "delete_users",
    VIEW_CONFIG = "view_config",
    UPDATE_CONFIG = "update_config",
    UPDATE_TAX_RULES = "update_tax_rules",
    UPDATE_COMMISSION_RULES = "update_commission_rules",
    VIEW_REPORTS = "view_reports",
    GENERATE_REPORTS = "generate_reports",
    EXPORT_REPORTS = "export_reports",
    VIEW_DISPUTES = "view_disputes",
    UPDATE_DISPUTES = "update_disputes",
    VIEW_API_KEYS = "view_api_keys",
    CREATE_API_KEYS = "create_api_keys",
    REVOKE_API_KEYS = "revoke_api_keys"
}
export declare const ROLE_PERMISSIONS: Record<UserRole, Permission[]>;
export interface JWTPayload {
    userId: string;
    email: string;
    role: UserRole;
    permissions: Permission[];
    sessionId?: string;
    iat?: number;
    exp?: number;
}
export interface AuthenticatedUser extends JWTPayload {
    ipAddress?: string;
    userAgent?: string;
}
export interface TokenPair {
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
}
//# sourceMappingURL=auth.types.d.ts.map