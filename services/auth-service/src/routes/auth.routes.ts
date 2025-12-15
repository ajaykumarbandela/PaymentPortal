import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { 
  validateRequest, 
  authenticateToken, 
  authorize,
  UserRole 
} from '@extrahand/shared';
import {
  registerSchema,
  loginSchema,
  updateUserSchema,
  changePasswordSchema,
  grantPermissionSchema,
} from '../dtos/auth.dto';

const router = Router();
const authController = new AuthController();

// Public routes
router.post(
  '/auth/register',
  validateRequest({ body: registerSchema }),
  authController.register
);

router.post(
  '/auth/login',
  validateRequest({ body: loginSchema }),
  authController.login
);

// Protected routes
router.get(
  '/auth/me',
  authenticateToken,
  authController.getCurrentUser
);

// User management (admin only)
router.get(
  '/users',
  authenticateToken,
  authorize(UserRole.SUPER_ADMIN, UserRole.FINANCE),
  authController.listUsers
);

router.get(
  '/users/:id',
  authenticateToken,
  authorize(UserRole.SUPER_ADMIN, UserRole.FINANCE),
  authController.getUserById
);

router.patch(
  '/users/:id',
  authenticateToken,
  authorize(UserRole.SUPER_ADMIN),
  validateRequest({ body: updateUserSchema }),
  authController.updateUser
);

router.post(
  '/users/:id/change-password',
  authenticateToken,
  validateRequest({ body: changePasswordSchema }),
  authController.changePassword
);

// Permission management (super admin only)
router.post(
  '/users/:id/permissions',
  authenticateToken,
  authorize(UserRole.SUPER_ADMIN),
  validateRequest({ body: grantPermissionSchema }),
  authController.grantPermission
);

router.delete(
  '/permissions/:id',
  authenticateToken,
  authorize(UserRole.SUPER_ADMIN),
  authController.revokePermission
);

export default router;
