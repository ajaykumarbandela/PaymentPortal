import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { logger } from '../utils/logger';
import { UserRole, Permission, JWTPayload, TokenPair, ROLE_PERMISSIONS } from '../types/auth.types';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'your-refresh-secret-key';
const ACCESS_TOKEN_EXPIRY = process.env.JWT_EXPIRES_IN || '15m'; // 15 minutes
const REFRESH_TOKEN_EXPIRY = '7d'; // 7 days

export class JWTService {
  /**
   * Generate access and refresh tokens
   */
  static generateTokenPair(
    userId: string,
    email: string,
    role: UserRole,
    sessionId?: string
  ): TokenPair {
    const permissions = this.getPermissionsForRole(role);
    
    const payload: JWTPayload = {
      userId,
      email,
      role,
      permissions,
      sessionId: sessionId || crypto.randomUUID(),
    };

    const accessToken = jwt.sign(payload, JWT_SECRET, {
      expiresIn: ACCESS_TOKEN_EXPIRY as string,
      issuer: 'extrahand-payment-portal',
      audience: 'extrahand-api',
    } as jwt.SignOptions);

    const refreshToken = jwt.sign(
      { userId, sessionId: payload.sessionId },
      JWT_REFRESH_SECRET,
      {
        expiresIn: REFRESH_TOKEN_EXPIRY,
        issuer: 'extrahand-payment-portal',
      }
    );

    // Parse expiry time to seconds
    const expiresIn = this.parseExpiryToSeconds(ACCESS_TOKEN_EXPIRY);

    logger.info('JWT tokens generated', { userId, role, sessionId: payload.sessionId });

    return {
      accessToken,
      refreshToken,
      expiresIn,
    };
  }

  /**
   * Verify and decode access token
   */
  static verifyAccessToken(token: string): JWTPayload {
    try {
      const decoded = jwt.verify(token, JWT_SECRET, {
        issuer: 'extrahand-payment-portal',
        audience: 'extrahand-api',
      }) as JWTPayload;

      return decoded;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        logger.warn('JWT token expired', { error: error.message });
        throw new Error('Token expired');
      } else if (error instanceof jwt.JsonWebTokenError) {
        logger.warn('Invalid JWT token', { error: error.message });
        throw new Error('Invalid token');
      }
      throw error;
    }
  }

  /**
   * Verify and decode refresh token
   */
  static verifyRefreshToken(token: string): { userId: string; sessionId: string } {
    try {
      const decoded = jwt.verify(token, JWT_REFRESH_SECRET, {
        issuer: 'extrahand-payment-portal',
      }) as { userId: string; sessionId: string };

      return decoded;
    } catch (error) {
      logger.warn('Invalid refresh token', { error });
      throw new Error('Invalid refresh token');
    }
  }

  /**
   * Refresh access token using refresh token
   */
  static async refreshAccessToken(
    refreshToken: string,
    getUserData: (userId: string) => Promise<{ email: string; role: UserRole }>
  ): Promise<TokenPair> {
    const { userId, sessionId } = this.verifyRefreshToken(refreshToken);
    
    // Fetch fresh user data
    const userData = await getUserData(userId);
    
    return this.generateTokenPair(userId, userData.email, userData.role, sessionId);
  }

  /**
   * Get permissions for a role
   */
  static getPermissionsForRole(role: UserRole): Permission[] {
    return ROLE_PERMISSIONS[role] || [];
  }

  /**
   * Check if user has specific permission
   */
  static hasPermission(userPermissions: Permission[], required: Permission): boolean {
    return userPermissions.includes(required);
  }

  /**
   * Check if user has any of the required permissions
   */
  static hasAnyPermission(userPermissions: Permission[], required: Permission[]): boolean {
    return required.some(permission => userPermissions.includes(permission));
  }

  /**
   * Check if user has all required permissions
   */
  static hasAllPermissions(userPermissions: Permission[], required: Permission[]): boolean {
    return required.every(permission => userPermissions.includes(permission));
  }

  /**
   * Check if user has required role
   */
  static hasRole(userRole: UserRole, required: UserRole | UserRole[]): boolean {
    const requiredRoles = Array.isArray(required) ? required : [required];
    return requiredRoles.includes(userRole);
  }

  /**
   * Decode token without verification (for debugging)
   */
  static decode(token: string): JWTPayload | null {
    try {
      return jwt.decode(token) as JWTPayload;
    } catch (error) {
      logger.error('Error decoding JWT', { error });
      return null;
    }
  }

  /**
   * Parse expiry time string to seconds
   */
  private static parseExpiryToSeconds(expiry: string): number {
    const match = expiry.match(/^(\d+)([smhd])$/);
    if (!match) return 900; // Default 15 minutes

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
  static generateSessionId(): string {
    return crypto.randomUUID();
  }

  /**
   * Blacklist token (requires Redis)
   */
  static async blacklistToken(token: string, redis: any): Promise<void> {
    try {
      const decoded = this.decode(token);
      if (!decoded || !decoded.exp) return;

      const ttl = decoded.exp - Math.floor(Date.now() / 1000);
      if (ttl > 0) {
        await redis.setex(`blacklist:${token}`, ttl, '1');
        logger.info('Token blacklisted', { userId: decoded.userId });
      }
    } catch (error) {
      logger.error('Error blacklisting token', { error });
    }
  }

  /**
   * Check if token is blacklisted
   */
  static async isTokenBlacklisted(token: string, redis: any): Promise<boolean> {
    try {
      const result = await redis.get(`blacklist:${token}`);
      return result !== null;
    } catch (error) {
      logger.error('Error checking token blacklist', { error });
      return false;
    }
  }
}

export default JWTService;
