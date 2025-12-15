import { Router } from 'express';
import { RefundController } from '../controllers/refund.controller';
import {
  validateRequest,
  authenticateToken,
  authorize,
  UserRole,
} from '@extrahand/shared';
import {
  createRefundSchema,
  approveRefundSchema,
  rejectRefundSchema,
} from '../dtos/refund.dto';

const router = Router();
const refundController = new RefundController();

router.post(
  '/refunds',
  authenticateToken,
  validateRequest({ body: createRefundSchema }),
  refundController.createRefund
);

router.post(
  '/refunds/:id/approve',
  authenticateToken,
  authorize(UserRole.SUPER_ADMIN, UserRole.FINANCE),
  validateRequest({ body: approveRefundSchema }),
  refundController.approveRefund
);

router.post(
  '/refunds/:id/reject',
  authenticateToken,
  authorize(UserRole.SUPER_ADMIN, UserRole.FINANCE),
  validateRequest({ body: rejectRefundSchema }),
  refundController.rejectRefund
);

router.get('/refunds', authenticateToken, refundController.listRefunds);
router.get('/refunds/:id', authenticateToken, refundController.getRefundById);

export default router;
