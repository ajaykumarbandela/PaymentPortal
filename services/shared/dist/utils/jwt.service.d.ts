import { UserRole, Permission, JWTPayload, TokenPair } from '../types/auth.types';
export declare class JWTService {
    /**
     * Generate access and refresh tokens
     */
    static generateTokenPair(userId: string, email: string, role: UserRole, sessionId?: string): TokenPair;
    /**
     * Verify and decode access token
     */
    static verifyAccessToken(token: string): JWTPayload;
    /**
     * Verify and decode refresh token
     */
    static verifyRefreshToken(token: string): {
        userId: string;
        sessionId: string;
    };
    /**
     * Refresh access token using refresh token
     */
    static refreshAccessToken(refreshToken: string, getUserData: (userId: string) => Promise<{
        email: string;
        role: UserRole;
    }>): Promise<TokenPair>;
    /**
     * Get permissions for a role
     */
    static getPermissionsForRole(role: UserRole): Permission[];
    /**
     * Check if user has specific permission
     */
    static hasPermission(userPermissions: Permission[], required: Permission): boolean;
    /**
     * Check if user has any of the required permissions
     */
    static hasAnyPermission(userPermissions: Permission[], required: Permission[]): boolean;
    /**
     * Check if user has all required permissions
     */
    static hasAllPermissions(userPermissions: Permission[], required: Permission[]): boolean;
    /**
     * Check if user has required role
     */
    static hasRole(userRole: UserRole, required: UserRole | UserRole[]): boolean;
    /**
     * Decode token without verification (for debugging)
     */
    static decode(token: string): JWTPayload | null;
    /**
     * Parse expiry time string to seconds
     */
    private static parseExpiryToSeconds;
    /**
     * Generate session ID
     */
    static generateSessionId(): string;
    /**
     * Blacklist token (requires Redis)
     */
    static blacklistToken(token: string, redis: any): Promise<void>;
    /**
     * Check if token is blacklisted
     */
    static isTokenBlacklisted(token: string, redis: any): Promise<boolean>;
}
export default JWTService;
//# sourceMappingURL=jwt.service.d.ts.map