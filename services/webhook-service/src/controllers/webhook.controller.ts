import { Request, Response } from 'express';
import { WebhookService } from '../services/webhook.service';
import { asyncHandler, logger } from '@extrahand/shared';

const webhookService = new WebhookService();

export class WebhookController {
  /**
   * POST /webhooks/razorpay
   * CRITICAL: Must respond within 200ms
   */
  handleRazorpayWebhook = asyncHandler(async (req: Request, res: Response) => {
    const signature = req.headers['x-razorpay-signature'] as string;
    const body = JSON.stringify(req.body);

    if (!signature) {
      logger.error('Missing webhook signature');
      return res.status(400).json({ error: 'Missing signature' });
    }

    try {
      const result = await webhookService.receiveWebhook(body, signature);

      // Respond immediately
      res.status(200).json({ success: true, ...result });
    } catch (error: any) {
      logger.error('Webhook verification failed', { error: error.message });
      res.status(400).json({ error: 'Invalid signature' });
    }
  });
}
