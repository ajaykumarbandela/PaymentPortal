import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { 
  NotFoundError, 
  UnauthorizedError, 
  ConflictError,
  logger,
  UserRole,
  JWTPayload
} from '@extrahand/shared';
import { RegisterDto, LoginDto, UpdateUserDto, ChangePasswordDto } from '../dtos/auth.dto';

const prisma = new PrismaClient();

export class AuthService {
  /**
   * Register a new admin user
   */
  async register(data: RegisterDto) {
    const existingUser = await prisma.adminUser.findUnique({
      where: { email: data.email },
    });

    if (existingUser) {
      throw new ConflictError('User with this email already exists');
    }

    const hashedPassword = await bcrypt.hash(data.password, 12);

    const user = await prisma.adminUser.create({
      data: {
        email: data.email,
        passwordHash: hashedPassword,
        name: data.name,
        role: data.role ? (data.role as any) : 'operations',
        isActive: true,
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });

    logger.info('User registered', { userId: user.id, email: user.email });

    return user;
  }

  /**
   * Login user and generate JWT tokens
   */
  async login(data: LoginDto) {
    const user = await prisma.adminUser.findUnique({
      where: { email: data.email },
      include: {
        permissions: true,
      },
    });

    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    if (!user.isActive) {
      throw new UnauthorizedError('Account is inactive');
    }

    const isPasswordValid = await bcrypt.compare(data.password, user.passwordHash);

    if (!isPasswordValid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    // Update last login
    await prisma.adminUser.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const permissions = user.permissions.map((p: any) => `${p.resource}:${p.action}`);

    const accessToken = this.generateAccessToken({
      userId: user.id,
      email: user.email,
      role: user.role as UserRole,
      permissions,
    });

    const refreshToken = this.generateRefreshToken(user.id);

    logger.info('User logged in', { userId: user.id, email: user.email });

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        permissions,
      },
      accessToken,
      refreshToken,
    };
  }

  /**
   * Get user by ID
   */
  async getUserById(userId: string) {
    const user = await prisma.adminUser.findUnique({
      where: { id: userId },
      include: {
        permissions: true,
      },
    });

    if (!user) {
      throw new NotFoundError('User');
    }

    return user;
  }

  /**
   * Update user
   */
  async updateUser(userId: string, data: UpdateUserDto) {
    const updateData: any = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.role !== undefined) updateData.role = data.role as any;
    if (data.isActive !== undefined) updateData.isActive = data.isActive;

    const user = await prisma.adminUser.update({
      where: { id: userId },
      data: updateData,
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        updatedAt: true,
      },
    });

    logger.info('User updated', { userId: user.id });

    return user;
  }

  /**
   * Change password
   */
  async changePassword(userId: string, data: ChangePasswordDto) {
    const user = await prisma.adminUser.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundError('User');
    }

    const isCurrentPasswordValid = await bcrypt.compare(
      data.currentPassword,
      user.passwordHash
    );

    if (!isCurrentPasswordValid) {
      throw new UnauthorizedError('Current password is incorrect');
    }

    const hashedPassword = await bcrypt.hash(data.newPassword, 12);

    await prisma.adminUser.update({
      where: { id: userId },
      data: { passwordHash: hashedPassword },
    });

    logger.info('Password changed', { userId });
  }

  /**
   * Grant permission to user
   */
  async grantPermission(userId: string, resource: string, action: string) {
    const permission = await prisma.permission.create({
      data: {
        userId,
        resource,
        action,
      },
    });

    logger.info('Permission granted', { userId, resource, action });

    return permission;
  }

  /**
   * Revoke permission from user
   */
  async revokePermission(permissionId: string) {
    await prisma.permission.delete({
      where: { id: permissionId },
    });

    logger.info('Permission revoked', { permissionId });
  }

  /**
   * List all users
   */
  async listUsers(filters?: { role?: UserRole; isActive?: boolean }) {
    const whereClause: any = {};
    if (filters?.role !== undefined) whereClause.role = filters.role as any;
    if (filters?.isActive !== undefined) whereClause.isActive = filters.isActive;

    const users = await prisma.adminUser.findMany({
      where: whereClause,
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return users;
  }

  /**
   * Generate access token
   */
  private generateAccessToken(payload: {
    userId: string;
    email: string;
    role: UserRole;
    permissions: string[];
  }): string {
    const jwtPayload: Omit<JWTPayload, 'iat' | 'exp'> = {
      userId: payload.userId,
      email: payload.email,
      role: payload.role,
      permissions: payload.permissions,
    };

    return jwt.sign(jwtPayload, process.env.JWT_SECRET || 'fallback-secret', {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d'
    } as any);
  }

  /**
   * Generate refresh token
   */
  private generateRefreshToken(userId: string): string {
    return jwt.sign({ userId }, process.env.JWT_SECRET || 'fallback-secret', {
      expiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || '30d'
    } as any);
  }
}