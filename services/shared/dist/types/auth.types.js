"use strict";
/**
 * Authentication and Authorization Type Definitions
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.ROLE_PERMISSIONS = exports.Permission = exports.UserRole = void 0;
var UserRole;
(function (UserRole) {
    UserRole["SUPER_ADMIN"] = "super_admin";
    UserRole["FINANCE"] = "finance";
    UserRole["OPERATIONS"] = "operations";
    UserRole["VIEWER"] = "viewer";
})(UserRole || (exports.UserRole = UserRole = {}));
var Permission;
(function (Permission) {
    // Payment permissions
    Permission["VIEW_PAYMENTS"] = "view_payments";
    Permission["CREATE_PAYMENTS"] = "create_payments";
    Permission["UPDATE_PAYMENTS"] = "update_payments";
    Permission["DELETE_PAYMENTS"] = "delete_payments";
    // Refund permissions
    Permission["VIEW_REFUNDS"] = "view_refunds";
    Permission["ISSUE_REFUNDS"] = "issue_refunds";
    Permission["APPROVE_REFUNDS"] = "approve_refunds";
    // Settlement permissions
    Permission["VIEW_SETTLEMENTS"] = "view_settlements";
    Permission["CREATE_SETTLEMENTS"] = "create_settlements";
    Permission["UPDATE_SETTLEMENTS"] = "update_settlements";
    Permission["APPROVE_SETTLEMENTS"] = "approve_settlements";
    // Payout permissions
    Permission["VIEW_PAYOUTS"] = "view_payouts";
    Permission["CREATE_PAYOUTS"] = "create_payouts";
    Permission["APPROVE_PAYOUTS"] = "approve_payouts";
    // User management
    Permission["VIEW_USERS"] = "view_users";
    Permission["CREATE_USERS"] = "create_users";
    Permission["UPDATE_USERS"] = "update_users";
    Permission["DELETE_USERS"] = "delete_users";
    // Configuration permissions
    Permission["VIEW_CONFIG"] = "view_config";
    Permission["UPDATE_CONFIG"] = "update_config";
    Permission["UPDATE_TAX_RULES"] = "update_tax_rules";
    Permission["UPDATE_COMMISSION_RULES"] = "update_commission_rules";
    // Report permissions
    Permission["VIEW_REPORTS"] = "view_reports";
    Permission["GENERATE_REPORTS"] = "generate_reports";
    Permission["EXPORT_REPORTS"] = "export_reports";
    // Dispute permissions
    Permission["VIEW_DISPUTES"] = "view_disputes";
    Permission["UPDATE_DISPUTES"] = "update_disputes";
    // API Key management
    Permission["VIEW_API_KEYS"] = "view_api_keys";
    Permission["CREATE_API_KEYS"] = "create_api_keys";
    Permission["REVOKE_API_KEYS"] = "revoke_api_keys";
})(Permission || (exports.Permission = Permission = {}));
// Role-Permission mapping
exports.ROLE_PERMISSIONS = {
    [UserRole.SUPER_ADMIN]: [
        // Super admin has all permissions
        ...Object.values(Permission),
    ],
    [UserRole.FINANCE]: [
        // Payment & Refund operations
        Permission.VIEW_PAYMENTS,
        Permission.CREATE_PAYMENTS,
        Permission.UPDATE_PAYMENTS,
        Permission.VIEW_REFUNDS,
        Permission.ISSUE_REFUNDS,
        Permission.APPROVE_REFUNDS,
        // Settlement operations
        Permission.VIEW_SETTLEMENTS,
        Permission.CREATE_SETTLEMENTS,
        Permission.UPDATE_SETTLEMENTS,
        Permission.APPROVE_SETTLEMENTS,
        // Payout operations
        Permission.VIEW_PAYOUTS,
        Permission.CREATE_PAYOUTS,
        Permission.APPROVE_PAYOUTS,
        // Reports
        Permission.VIEW_REPORTS,
        Permission.GENERATE_REPORTS,
        Permission.EXPORT_REPORTS,
        // Config (read-only for tax/commission)
        Permission.VIEW_CONFIG,
        // Disputes
        Permission.VIEW_DISPUTES,
        Permission.UPDATE_DISPUTES,
    ],
    [UserRole.OPERATIONS]: [
        // Payment operations (limited)
        Permission.VIEW_PAYMENTS,
        Permission.UPDATE_PAYMENTS,
        // Refund operations (view & create, but not approve)
        Permission.VIEW_REFUNDS,
        Permission.ISSUE_REFUNDS,
        // Settlement operations (view only)
        Permission.VIEW_SETTLEMENTS,
        // Payout operations (view & create)
        Permission.VIEW_PAYOUTS,
        Permission.CREATE_PAYOUTS,
        // Reports (view only)
        Permission.VIEW_REPORTS,
        // Disputes
        Permission.VIEW_DISPUTES,
        Permission.UPDATE_DISPUTES,
    ],
    [UserRole.VIEWER]: [
        // Read-only access
        Permission.VIEW_PAYMENTS,
        Permission.VIEW_REFUNDS,
        Permission.VIEW_SETTLEMENTS,
        Permission.VIEW_PAYOUTS,
        Permission.VIEW_REPORTS,
        Permission.VIEW_DISPUTES,
        Permission.VIEW_CONFIG,
    ],
};
//# sourceMappingURL=auth.types.js.map