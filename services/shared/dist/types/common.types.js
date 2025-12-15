"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuditAction = exports.UserRole = exports.SettlementStatus = exports.RefundStatus = exports.PaymentMethod = exports.PaymentStatus = void 0;
var PaymentStatus;
(function (PaymentStatus) {
    PaymentStatus["PENDING"] = "pending";
    PaymentStatus["AUTHORIZED"] = "authorized";
    PaymentStatus["CAPTURED"] = "captured";
    PaymentStatus["FAILED"] = "failed";
    PaymentStatus["REFUNDED"] = "refunded";
    PaymentStatus["PARTIAL_REFUND"] = "partial_refund";
})(PaymentStatus || (exports.PaymentStatus = PaymentStatus = {}));
var PaymentMethod;
(function (PaymentMethod) {
    PaymentMethod["CARD"] = "card";
    PaymentMethod["UPI"] = "upi";
    PaymentMethod["NETBANKING"] = "netbanking";
    PaymentMethod["WALLET"] = "wallet";
    PaymentMethod["EMI"] = "emi";
})(PaymentMethod || (exports.PaymentMethod = PaymentMethod = {}));
var RefundStatus;
(function (RefundStatus) {
    RefundStatus["PENDING"] = "pending";
    RefundStatus["PROCESSING"] = "processing";
    RefundStatus["PROCESSED"] = "processed";
    RefundStatus["FAILED"] = "failed";
    RefundStatus["CANCELLED"] = "cancelled";
})(RefundStatus || (exports.RefundStatus = RefundStatus = {}));
var SettlementStatus;
(function (SettlementStatus) {
    SettlementStatus["PENDING"] = "pending";
    SettlementStatus["PROCESSING"] = "processing";
    SettlementStatus["COMPLETED"] = "completed";
    SettlementStatus["FAILED"] = "failed";
})(SettlementStatus || (exports.SettlementStatus = SettlementStatus = {}));
var UserRole;
(function (UserRole) {
    UserRole["SUPER_ADMIN"] = "super_admin";
    UserRole["FINANCE"] = "finance";
    UserRole["OPERATIONS"] = "operations";
})(UserRole || (exports.UserRole = UserRole = {}));
var AuditAction;
(function (AuditAction) {
    AuditAction["CREATE"] = "create";
    AuditAction["UPDATE"] = "update";
    AuditAction["DELETE"] = "delete";
    AuditAction["VIEW"] = "view";
    AuditAction["APPROVE"] = "approve";
    AuditAction["REJECT"] = "reject";
    AuditAction["EXPORT"] = "export";
})(AuditAction || (exports.AuditAction = AuditAction = {}));
//# sourceMappingURL=common.types.js.map