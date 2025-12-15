import { Request, Response } from 'express';
import { WebhookService } from '../services/webhook.service.enhanced';
import { asyncHandler, logger } from '@extrahand/shared';

const webhookService = new WebhookService();

export class WebhookController {
  /**
   * POST /webhooks/razorpay
   * CRITICAL: Must respond within 200ms
   */
  handleRazorpayWebhook = asyncHandler(async (req: Request, res: Response) => {
    const startTime = Date.now();
    const signature = req.headers['x-razorpay-signature'] as string;
    const body = JSON.stringify(req.body);

    if (!signature) {
      logger.error('Missing webhook signature', {
        correlationId: req.headers['x-correlation-id'],
      });
      return res.status(400).json({ error: 'Missing signature' });
    }

    try {
      const result = await webhookService.receiveWebhook(body, signature);

      const processingTime = Date.now() - startTime;

      logger.info('Webhook response sent', {
        correlationId: req.headers['x-correlation-id'],
        processingTimeMs: processingTime,
        webhookEventId: result.webhookEventId,
        duplicate: result.duplicate,
      });

      // Respond immediately (< 200ms)
      res.status(200).json({
        success: true,
        received: true,
        webhookEventId: result.webhookEventId,
      });
    } catch (error: any) {
      const processingTime = Date.now() - startTime;

      logger.error('Webhook verification failed', {
        correlationId: req.headers['x-correlation-id'],
        error: error.message,
        processingTimeMs: processingTime,
      });

      res.status(400).json({ error: 'Invalid signature' });
    }
  });

  /**
   * GET /webhooks/metrics
   * Get webhook processing metrics
   */
  getMetrics = asyncHandler(async (req: Request, res: Response) => {
    const metrics = webhookService.getMetrics();

    res.json({
      success: true,
      data: metrics,
      meta: {
        correlationId: req.headers['x-correlation-id'],
        timestamp: new Date().toISOString(),
      },
    });
  });

  /**
   * POST /webhooks/test
   * Test webhook processing (development only)
   */
  testWebhook = asyncHandler(async (req: Request, res: Response) => {
    if (process.env.NODE_ENV === 'production') {
      return res.status(403).json({ error: 'Not available in production' });
    }

    const testPayload = req.body;

    logger.info('Test webhook received', {
      correlationId: req.headers['x-correlation-id'],
      event: testPayload.event,
    });

    res.json({
      success: true,
      message: 'Test webhook received',
      payload: testPayload,
    });
  });
}
