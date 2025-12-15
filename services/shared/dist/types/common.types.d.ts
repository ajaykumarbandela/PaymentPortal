export declare enum PaymentStatus {
    PENDING = "pending",
    AUTHORIZED = "authorized",
    CAPTURED = "captured",
    FAILED = "failed",
    REFUNDED = "refunded",
    PARTIAL_REFUND = "partial_refund"
}
export declare enum PaymentMethod {
    CARD = "card",
    UPI = "upi",
    NETBANKING = "netbanking",
    WALLET = "wallet",
    EMI = "emi"
}
export declare enum RefundStatus {
    PENDING = "pending",
    PROCESSING = "processing",
    PROCESSED = "processed",
    FAILED = "failed",
    CANCELLED = "cancelled"
}
export declare enum SettlementStatus {
    PENDING = "pending",
    PROCESSING = "processing",
    COMPLETED = "completed",
    FAILED = "failed"
}
export declare enum UserRole {
    SUPER_ADMIN = "super_admin",
    FINANCE = "finance",
    OPERATIONS = "operations"
}
export declare enum AuditAction {
    CREATE = "create",
    UPDATE = "update",
    DELETE = "delete",
    VIEW = "view",
    APPROVE = "approve",
    REJECT = "reject",
    EXPORT = "export"
}
export interface PaginationParams {
    page: number;
    limit: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
}
export interface PaginatedResponse<T> {
    data: T[];
    pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
    };
}
export interface ApiResponse<T> {
    success: boolean;
    data?: T;
    error?: {
        code: string;
        message: string;
        details?: any;
    };
    meta?: {
        correlationId: string;
        timestamp: string;
    };
}
export interface MoneyAmount {
    amountPaise: number;
    currency: string;
}
export interface FeeCalculation {
    grossAmountPaise: number;
    razorpayFeePaise: number;
    gstPaise: number;
    totalFeePaise: number;
    netAmountPaise: number;
}
export interface JWTPayload {
    userId: string;
    email: string;
    role: UserRole;
    permissions?: string[];
    iat: number;
    exp: number;
}
//# sourceMappingURL=common.types.d.ts.map