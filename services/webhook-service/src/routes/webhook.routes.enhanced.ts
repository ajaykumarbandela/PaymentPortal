import { Router } from 'express';
import { WebhookController } from '../controllers/webhook.controller.enhanced';
import { authenticateToken } from '@extrahand/shared';

const router = Router();
const webhookController = new WebhookController();

// Webhook endpoint (no auth - verified by signature)
router.post('/webhooks/razorpay', webhookController.handleRazorpayWebhook);

// Metrics endpoint (requires auth)
router.get('/webhooks/metrics', authenticateToken, webhookController.getMetrics);

// Test endpoint (development only)
router.post('/webhooks/test', webhookController.testWebhook);

export default router;
