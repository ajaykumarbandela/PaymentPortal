import { Router } from 'express';
import { WebhookController } from '../controllers/webhook.controller';

const router = Router();
const webhookController = new WebhookController();

// No auth required - verified by signature
router.post('/webhooks/razorpay', webhookController.handleRazorpayWebhook);

export default router;
