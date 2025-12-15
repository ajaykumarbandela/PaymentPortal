/**
 * Authentication and Authorization Type Definitions
 */

export enum UserRole {
  SUPER_ADMIN = 'super_admin',
  FINANCE = 'finance',
  OPERATIONS = 'operations',
  VIEWER = 'viewer',
}

export enum Permission {
  // Payment permissions
  VIEW_PAYMENTS = 'view_payments',
  CREATE_PAYMENTS = 'create_payments',
  UPDATE_PAYMENTS = 'update_payments',
  DELETE_PAYMENTS = 'delete_payments',
  
  // Refund permissions
  VIEW_REFUNDS = 'view_refunds',
  ISSUE_REFUNDS = 'issue_refunds',
  APPROVE_REFUNDS = 'approve_refunds',
  
  // Settlement permissions
  VIEW_SETTLEMENTS = 'view_settlements',
  CREATE_SETTLEMENTS = 'create_settlements',
  UPDATE_SETTLEMENTS = 'update_settlements',
  APPROVE_SETTLEMENTS = 'approve_settlements',
  
  // Payout permissions
  VIEW_PAYOUTS = 'view_payouts',
  CREATE_PAYOUTS = 'create_payouts',
  APPROVE_PAYOUTS = 'approve_payouts',
  
  // User management
  VIEW_USERS = 'view_users',
  CREATE_USERS = 'create_users',
  UPDATE_USERS = 'update_users',
  DELETE_USERS = 'delete_users',
  
  // Configuration permissions
  VIEW_CONFIG = 'view_config',
  UPDATE_CONFIG = 'update_config',
  UPDATE_TAX_RULES = 'update_tax_rules',
  UPDATE_COMMISSION_RULES = 'update_commission_rules',
  
  // Report permissions
  VIEW_REPORTS = 'view_reports',
  GENERATE_REPORTS = 'generate_reports',
  EXPORT_REPORTS = 'export_reports',
  
  // Dispute permissions
  VIEW_DISPUTES = 'view_disputes',
  UPDATE_DISPUTES = 'update_disputes',
  
  // API Key management
  VIEW_API_KEYS = 'view_api_keys',
  CREATE_API_KEYS = 'create_api_keys',
  REVOKE_API_KEYS = 'revoke_api_keys',
}

// Role-Permission mapping
export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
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
