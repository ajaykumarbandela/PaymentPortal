import { Router } from 'express';
import { PaymentController } from '../controllers/payment.controller';
import {
  validateRequest,
  authenticateToken,
  authorize,
  idempotencyMiddleware,
  UserRole,
} from '@extrahand/shared';
import {
  createOrderSchema,
  capturePaymentSchema,
  getPaymentsQuerySchema,
} from '../dtos/payment.dto';

const router = Router();
const paymentController = new PaymentController();

// Create order (with idempotency)
router.post(
  '/orders',
  authenticateToken,
  idempotencyMiddleware(),
  validateRequest({ body: createOrderSchema }),
  paymentController.createOrder
);

// Capture payment
router.post(
  '/payments/capture',
  authenticateToken,
  idempotencyMiddleware(),
  validateRequest({ body: capturePaymentSchema }),
  paymentController.capturePayment
);

// List payments
router.get(
  '/payments',
  authenticateToken,
  validateRequest({ query: getPaymentsQuerySchema }),
  paymentController.listPayments
);

// Get payment by ID
router.get(
  '/payments/:id',
  authenticateToken,
  paymentController.getPaymentById
);

// Get payment statistics (admin only)
router.get(
  '/payments/stats',
  authenticateToken,
  authorize(UserRole.SUPER_ADMIN, UserRole.FINANCE),
  paymentController.getPaymentStats
);

export default router;
