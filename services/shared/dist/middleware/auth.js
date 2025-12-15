"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.checkPermission = exports.authorize = exports.authenticateToken = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const error_handler_1 = require("./error-handler");
const auth_types_1 = require("../types/auth.types");
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) {
        throw new error_handler_1.UnauthorizedError('Access token required');
    }
    try {
        const secret = process.env.JWT_SECRET || 'your-secret-key';
        const decoded = jsonwebtoken_1.default.verify(token, secret);
        req.user = decoded;
        next();
    }
    catch (error) {
        throw new error_handler_1.UnauthorizedError('Invalid or expired token');
    }
};
exports.authenticateToken = authenticateToken;
const authorize = (...allowedRoles) => {
    return (req, res, next) => {
        if (!req.user) {
            throw new error_handler_1.UnauthorizedError('Authentication required');
        }
        if (!allowedRoles.includes(req.user.role)) {
            throw new error_handler_1.ForbiddenError(`Access denied. Required roles: ${allowedRoles.join(', ')}`);
        }
        next();
    };
};
exports.authorize = authorize;
const checkPermission = (resource, action) => {
    return (req, res, next) => {
        if (!req.user) {
            throw new error_handler_1.UnauthorizedError('Authentication required');
        }
        const requiredPermission = `${resource}:${action}`;
        if (req.user.role === auth_types_1.UserRole.SUPER_ADMIN) {
            // Super admin has all permissions
            return next();
        }
        if (!req.user.permissions?.some((p) => p === requiredPermission)) {
            throw new error_handler_1.ForbiddenError(`Missing permission: ${requiredPermission}`);
        }
        next();
    };
};
exports.checkPermission = checkPermission;
//# sourceMappingURL=auth.js.map