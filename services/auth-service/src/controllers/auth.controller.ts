import { Request, Response } from 'express';
import { AuthService } from '../services/auth.service';
import { asyncHandler, logger } from '@extrahand/shared';

const authService = new AuthService();

export class AuthController {
  /**
   * POST /auth/register
   */
  register = asyncHandler(async (req: Request, res: Response) => {
    const user = await authService.register(req.body);

    logger.info('User registered successfully', {
      correlationId: req.headers['x-correlation-id'],
      userId: user.id,
    });

    res.status(201).json({
      success: true,
      data: user,
      meta: {
        correlationId: req.headers['x-correlation-id'],
        timestamp: new Date().toISOString(),
      },
    });
  });

  /**
   * POST /auth/login
   */
  login = asyncHandler(async (req: Request, res: Response) => {
    const result = await authService.login(req.body);

    logger.info('User logged in successfully', {
      correlationId: req.headers['x-correlation-id'],
      userId: result.user.id,
    });

    res.json({
      success: true,
      data: result,
      meta: {
        correlationId: req.headers['x-correlation-id'],
        timestamp: new Date().toISOString(),
      },
    });
  });

  /**
   * GET /auth/me
   */
  getCurrentUser = asyncHandler(async (req: Request, res: Response) => {
    const user = await authService.getUserById(req.user!.userId);

    res.json({
      success: true,
      data: user,
      meta: {
        correlationId: req.headers['x-correlation-id'],
        timestamp: new Date().toISOString(),
      },
    });
  });

  /**
   * GET /users
   */
  listUsers = asyncHandler(async (req: Request, res: Response) => {
    const { role, isActive } = req.query;

    const users = await authService.listUsers({
      role: role as any,
      isActive: isActive === 'true',
    });

    res.json({
      success: true,
      data: users,
      meta: {
        correlationId: req.headers['x-correlation-id'],
        timestamp: new Date().toISOString(),
      },
    });
  });

  /**
   * GET /users/:id
   */
  getUserById = asyncHandler(async (req: Request, res: Response) => {
    const user = await authService.getUserById(req.params.id);

    res.json({
      success: true,
      data: user,
      meta: {
        correlationId: req.headers['x-correlation-id'],
        timestamp: new Date().toISOString(),
      },
    });
  });

  /**
   * PATCH /users/:id
   */
  updateUser = asyncHandler(async (req: Request, res: Response) => {
    const user = await authService.updateUser(req.params.id, req.body);

    res.json({
      success: true,
      data: user,
      meta: {
        correlationId: req.headers['x-correlation-id'],
        timestamp: new Date().toISOString(),
      },
    });
  });

  /**
   * POST /users/:id/change-password
   */
  changePassword = asyncHandler(async (req: Request, res: Response) => {
    await authService.changePassword(req.params.id, req.body);

    res.json({
      success: true,
      data: { message: 'Password changed successfully' },
      meta: {
        correlationId: req.headers['x-correlation-id'],
        timestamp: new Date().toISOString(),
      },
    });
  });

  /**
   * POST /users/:id/permissions
   */
  grantPermission = asyncHandler(async (req: Request, res: Response) => {
    const { resource, action } = req.body;
    const permission = await authService.grantPermission(
      req.params.id,
      resource,
      action
    );

    res.status(201).json({
      success: true,
      data: permission,
      meta: {
        correlationId: req.headers['x-correlation-id'],
        timestamp: new Date().toISOString(),
      },
    });
  });

  /**
   * DELETE /permissions/:id
   */
  revokePermission = asyncHandler(async (req: Request, res: Response) => {
    await authService.revokePermission(req.params.id);

    res.json({
      success: true,
      data: { message: 'Permission revoked successfully' },
      meta: {
        correlationId: req.headers['x-correlation-id'],
        timestamp: new Date().toISOString(),
      },
    });
  });
}
