import { PrismaClient } from '@prisma/client';
import { logger, RazorpayUtils } from '@extrahand/shared';
import { Queue } from 'bullmq';
import Redis from 'ioredis';

const prisma = new PrismaClient();

export class WebhookService {
  private webhookQueue: Queue;

  constructor() {
    const redis = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
      maxRetriesPerRequest: null,
    });

    this.webhookQueue = new Queue('webhooks', { connection: redis });
  }

  /**
   * Receive and verify Razorpay webhook
   * MUST respond quickly (< 200ms)
   */
  async receiveWebhook(body: string, signature: string) {
    // Verify signature
    const isValid = RazorpayUtils.verifyWebhookSignature(
      body,
      signature,
      process.env.RAZORPAY_WEBHOOK_SECRET!
    );

    if (!isValid) {
      logger.error('Invalid webhook signature');
      throw new Error('Invalid signature');
    }

    const payload = JSON.parse(body);
    const eventId = payload.event;

    // Check for duplicate
    const existing = await prisma.webhookEvent.findUnique({
      where: { eventId },
    });

    if (existing) {
      logger.info('Duplicate webhook event, ignoring', { eventId });
      return { received: true, duplicate: true };
    }

    // Store webhook event
    await prisma.webhookEvent.create({
      data: {
        eventId,
        eventType: payload.event,
        payload,
        signature,
        status: 'pending',
      },
    });

    // Enqueue for async processing
    await this.webhookQueue.add('process-webhook', {
      eventId,
      event: payload.event,
      payload,
    });

    logger.info('Webhook received and queued', { eventId, event: payload.event });

    return { received: true };
  }

  /**
   * Process webhook event (async worker)
   */
  async processWebhookEvent(eventId: string) {
    const webhookEvent = await prisma.webhookEvent.findUnique({
      where: { eventId },
    });

    if (!webhookEvent) {
      throw new Error(`Webhook event not found: ${eventId}`);
    }

    try {
      const payload = webhookEvent.payload as any;
      const entity = payload.payload;

      switch (payload.event) {
        case 'payment.captured':
          await this.handlePaymentCaptured(entity.payment);
          break;

        case 'payment.failed':
          await this.handlePaymentFailed(entity.payment);
          break;

        case 'refund.processed':
          await this.handleRefundProcessed(entity.refund);
          break;

        case 'refund.failed':
          await this.handleRefundFailed(entity.refund);
          break;

        case 'settlement.processed':
          await this.handleSettlementProcessed(entity.settlement);
          break;

        default:
          logger.warn('Unhandled webhook event type', { event: payload.event });
      }

      await prisma.webhookEvent.update({
        where: { eventId },
        data: {
          status: 'processed',
          processedAt: new Date(),
        },
      });

      logger.info('Webhook processed successfully', { eventId });
    } catch (error: any) {
      await prisma.webhookEvent.update({
        where: { eventId },
        data: {
          status: 'failed',
          errorMessage: error.message,
          attemptCount: { increment: 1 },
          lastAttemptAt: new Date(),
        },
      });

      logger.error('Failed to process webhook', { eventId, error: error.message });
      throw error;
    }
  }

  private async handlePaymentCaptured(paymentData: any) {
    await prisma.payment.updateMany({
      where: { razorpayPaymentId: paymentData.id },
      data: {
        status: 'captured',
        capturedAt: new Date(paymentData.captured_at * 1000),
      },
    });
    logger.info('Payment captured webhook processed', { paymentId: paymentData.id });
  }

  private async handlePaymentFailed(paymentData: any) {
    await prisma.payment.updateMany({
      where: { razorpayPaymentId: paymentData.id },
      data: {
        status: 'failed',
        failedAt: new Date(),
        errorCode: paymentData.error_code,
        errorDescription: paymentData.error_description,
      },
    });
    logger.info('Payment failed webhook processed', { paymentId: paymentData.id });
  }

  private async handleRefundProcessed(refundData: any) {
    await prisma.refund.updateMany({
      where: { razorpayRefundId: refundData.id },
      data: {
        status: 'processed',
        processedAt: new Date(),
      },
    });
    logger.info('Refund processed webhook handled', { refundId: refundData.id });
  }

  private async handleRefundFailed(refundData: any) {
    await prisma.refund.updateMany({
      where: { razorpayRefundId: refundData.id },
      data: {
        status: 'failed',
        failedAt: new Date(),
        errorCode: refundData.error_code,
        errorDescription: refundData.error_description,
      },
    });
    logger.info('Refund failed webhook handled', { refundId: refundData.id });
  }

  private async handleSettlementProcessed(settlementData: any) {
    logger.info('Settlement processed webhook received', { settlementId: settlementData.id });
    // Settlement processing logic would go here
  }
}
