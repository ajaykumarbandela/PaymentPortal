"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.JWTService = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const crypto_1 = __importDefault(require("crypto"));
const logger_1 = require("../utils/logger");
const auth_types_1 = require("../types/auth.types");
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'your-refresh-secret-key';
const ACCESS_TOKEN_EXPIRY = process.env.JWT_EXPIRES_IN || '15m'; // 15 minutes
const REFRESH_TOKEN_EXPIRY = '7d'; // 7 days
class JWTService {
    /**
     * Generate access and refresh tokens
     */
    static generateTokenPair(userId, email, role, sessionId) {
        const permissions = this.getPermissionsForRole(role);
        const payload = {
            userId,
            email,
            role,
            permissions,
            sessionId: sessionId || crypto_1.default.randomUUID(),
        };
        const accessToken = jsonwebtoken_1.default.sign(payload, JWT_SECRET, {
            expiresIn: ACCESS_TOKEN_EXPIRY,
            issuer: 'extrahand-payment-portal',
            audience: 'extrahand-api',
        });
        const refreshToken = jsonwebtoken_1.default.sign({ userId, sessionId: payload.sessionId }, JWT_REFRESH_SECRET, {
            expiresIn: REFRESH_TOKEN_EXPIRY,
            issuer: 'extrahand-payment-portal',
        });
        // Parse expiry time to seconds
        const expiresIn = this.parseExpiryToSeconds(ACCESS_TOKEN_EXPIRY);
        logger_1.logger.info('JWT tokens generated', { userId, role, sessionId: payload.sessionId });
        return {
            accessToken,
            refreshToken,
            expiresIn,
        };
    }
    /**
     * Verify and decode access token
     */
    static verifyAccessToken(token) {
        try {
            const decoded = jsonwebtoken_1.default.verify(token, JWT_SECRET, {
                issuer: 'extrahand-payment-portal',
                audience: 'extrahand-api',
            });
            return decoded;
        }
        catch (error) {
            if (error instanceof jsonwebtoken_1.default.TokenExpiredError) {
                logger_1.logger.warn('JWT token expired', { error: error.message });
                throw new Error('Token expired');
            }
            else if (error instanceof jsonwebtoken_1.default.JsonWebTokenError) {
                logger_1.logger.warn('Invalid JWT token', { error: error.message });
                throw new Error('Invalid token');
            }
            throw error;
        }
    }
    /**
     * Verify and decode refresh token
     */
    static verifyRefreshToken(token) {
        try {
            const decoded = jsonwebtoken_1.default.verify(token, JWT_REFRESH_SECRET, {
                issuer: 'extrahand-payment-portal',
            });
            return decoded;
        }
        catch (error) {
            logger_1.logger.warn('Invalid refresh token', { error });
            throw new Error('Invalid refresh token');
        }
    }
    /**
     * Refresh access token using refresh token
     */
    static async refreshAccessToken(refreshToken, getUserData) {
        const { userId, sessionId } = this.verifyRefreshToken(refreshToken);
        // Fetch fresh user data
        const userData = await getUserData(userId);
        return this.generateTokenPair(userId, userData.email, userData.role, sessionId);
    }
    /**
     * Get permissions for a role
     */
    static getPermissionsForRole(role) {
        return auth_types_1.ROLE_PERMISSIONS[role] || [];
    }
    /**
     * Check if user has specific permission
     */
    static hasPermission(userPermissions, required) {
        return userPermissions.includes(required);
    }
    /**
     * Check if user has any of the required permissions
     */
    static hasAnyPermission(userPermissions, required) {
        return required.some(permission => userPermissions.includes(permission));
    }
    /**
     * Check if user has all required permissions
     */
    static hasAllPermissions(userPermissions, required) {
        return required.every(permission => userPermissions.includes(permission));
    }
    /**
     * Check if user has required role
     */
    static hasRole(userRole, required) {
        const requiredRoles = Array.isArray(required) ? required : [required];
        return requiredRoles.includes(userRole);
    }
    /**
     * Decode token without verification (for debugging)
     */
    static decode(token) {
        try {
            return jsonwebtoken_1.default.decode(token);
        }
        catch (error) {
            logger_1.logger.error('Error decoding JWT', { error });
            return null;
        }
    }
    /**
     * Parse expiry time string to seconds
     */
    static parseExpiryToSeconds(expiry) {
        const match = expiry.match(/^(\d+)([smhd])$/);
        if (!match)
            return 900; // Default 15 minutes
        const value = parseInt(match[1]);
        const unit = match[2];
        switch (unit) {
            case 's': return value;
            case 'm': return value * 60;
            case 'h': return value * 60 * 60;
            case 'd': return value * 60 * 60 * 24;
            default: return 900;
        }
    }
    /**
     * Generate session ID
     */
    static generateSessionId() {
        return crypto_1.default.randomUUID();
    }
    /**
     * Blacklist token (requires Redis)
     */
    static async blacklistToken(token, redis) {
        try {
            const decoded = this.decode(token);
            if (!decoded || !decoded.exp)
                return;
            const ttl = decoded.exp - Math.floor(Date.now() / 1000);
            if (ttl > 0) {
                await redis.setex(`blacklist:${token}`, ttl, '1');
                logger_1.logger.info('Token blacklisted', { userId: decoded.userId });
            }
        }
        catch (error) {
            logger_1.logger.error('Error blacklisting token', { error });
        }
    }
    /**
     * Check if token is blacklisted
     */
    static async isTokenBlacklisted(token, redis) {
        try {
            const result = await redis.get(`blacklist:${token}`);
            return result !== null;
        }
        catch (error) {
            logger_1.logger.error('Error checking token blacklist', { error });
            return false;
        }
    }
}
exports.JWTService = JWTService;
exports.default = JWTService;
//# sourceMappingURL=jwt.service.js.map