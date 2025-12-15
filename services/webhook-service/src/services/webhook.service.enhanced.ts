import { PrismaClient } from '@prisma/client';
import { logger } from '@extrahand/shared';
import { Queue } from 'bullmq';
import Redis from 'ioredis';
import { RazorpayGatewayAdapter } from '@extrahand/gateway-adapter';

const prisma = new PrismaClient();

interface WebhookMetrics {
  received: number;
  processed: number;
  failed: number;
  duplicates: number;
  processingTimeMs: number[];
}

export class WebhookService {
  private webhookQueue: Queue;
  private gatewayAdapter: RazorpayGatewayAdapter;
  private metrics: WebhookMetrics;

  constructor() {
    const redis = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
      password: process.env.REDIS_PASSWORD,
      maxRetriesPerRequest: null,
    });

    this.webhookQueue = new Queue('webhooks', { connection: redis });

    this.gatewayAdapter = new RazorpayGatewayAdapter({
      keyId: process.env.RAZORPAY_KEY_ID!,
      keySecret: process.env.RAZORPAY_KEY_SECRET!,
      webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET!,
    });

    this.metrics = {
      received: 0,
      processed: 0,
      failed: 0,
      duplicates: 0,
      processingTimeMs: [],
    };
  }

  /**
   * Receive and verify Razorpay webhook
   * MUST respond quickly (< 200ms)
   */
  async receiveWebhook(body: string, signature: string) {
    const startTime = Date.now();
    this.metrics.received++;

    // Verify signature (timing-safe comparison)
    const isValid = this.gatewayAdapter.verifyWebhookSignature(body, signature);

    if (!isValid) {
      logger.error('Invalid webhook signature', {
        signature: signature.substring(0, 20),
      });
      throw new Error('Invalid signature');
    }

    const payload = JSON.parse(body);
    const eventId = payload.event + '_' + (payload.payload?.payment?.entity?.id || payload.payload?.refund?.entity?.id || Date.now());

    // Check for duplicate (idempotency)
    const existing = await prisma.webhookEvent.findUnique({
      where: { eventId },
    });

    if (existing) {
      this.metrics.duplicates++;
      logger.info('Duplicate webhook event, ignoring', { eventId });
      return { received: true, duplicate: true };
    }

    // Store webhook event (fast write)
    const webhookEvent = await prisma.webhookEvent.create({
      data: {
        eventId,
        eventType: payload.event,
        payload,
        signature,
        status: 'pending',
        attemptCount: 0,
      },
    });

    // Enqueue for async processing (non-blocking)
    await this.webhookQueue.add(
      'process-webhook',
      {
        webhookEventId: webhookEvent.id,
        eventId,
        event: payload.event,
        payload,
      },
      {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 5000,
        },
        removeOnComplete: {
          age: 86400, // Keep for 24 hours
          count: 1000,
        },
      }
    );

    const processingTime = Date.now() - startTime;
    this.metrics.processingTimeMs.push(processingTime);

    // Keep only last 1000 measurements
    if (this.metrics.processingTimeMs.length > 1000) {
      this.metrics.processingTimeMs.shift();
    }

    logger.info('Webhook received and queued', {
      eventId,
      event: payload.event,
      processingTimeMs: processingTime,
    });

    return { received: true, webhookEventId: webhookEvent.id };
  }

  /**
   * Process webhook event (async worker)
   */
  async processWebhookEvent(webhookEventId: string) {
    const webhookEvent = await prisma.webhookEvent.findUnique({
      where: { id: webhookEventId },
    });

    if (!webhookEvent) {
      throw new Error(`Webhook event not found: ${webhookEventId}`);
    }

    const startTime = Date.now();

    try {
      const payload = webhookEvent.payload as any;
      const entity = payload.payload;

      logger.info('Processing webhook event', {
        webhookEventId,
        eventType: webhookEvent.eventType,
        attempt: webhookEvent.attemptCount + 1,
      });

      // Route to appropriate handler
      switch (payload.event) {
        case 'payment.authorized':
          await this.handlePaymentAuthorized(entity.payment.entity);
          break;

        case 'payment.captured':
          await this.handlePaymentCaptured(entity.payment.entity);
          break;

        case 'payment.failed':
          await this.handlePaymentFailed(entity.payment.entity);
          break;

        case 'order.paid':
          await this.handleOrderPaid(entity.order.entity);
          break;

        case 'refund.created':
          await this.handleRefundCreated(entity.refund.entity);
          break;

        case 'refund.processed':
          await this.handleRefundProcessed(entity.refund.entity);
          break;

        case 'refund.failed':
          await this.handleRefundFailed(entity.refund.entity);
          break;

        case 'refund.speed_changed':
          await this.handleRefundSpeedChanged(entity.refund.entity);
          break;

        case 'settlement.processed':
          await this.handleSettlementProcessed(entity.settlement.entity);
          break;

        case 'payout.processed':
          await this.handlePayoutProcessed(entity.payout.entity);
          break;

        case 'payout.reversed':
          await this.handlePayoutReversed(entity.payout.entity);
          break;

        case 'payout.failed':
          await this.handlePayoutFailed(entity.payout.entity);
          break;

        default:
          logger.warn('Unhandled webhook event type', {
            event: payload.event,
            webhookEventId,
          });
      }

      // Mark as processed
      await prisma.webhookEvent.update({
        where: { id: webhookEventId },
        data: {
          status: 'processed',
          processedAt: new Date(),
          attemptCount: { increment: 1 },
          lastAttemptAt: new Date(),
        },
      });

      const processingTime = Date.now() - startTime;
      this.metrics.processed++;

      logger.info('Webhook processed successfully', {
        webhookEventId,
        eventType: webhookEvent.eventType,
        processingTimeMs: processingTime,
      });
    } catch (error: any) {
      this.metrics.failed++;

      await prisma.webhookEvent.update({
        where: { id: webhookEventId },
        data: {
          status: 'failed',
          errorMessage: error.message,
          attemptCount: { increment: 1 },
          lastAttemptAt: new Date(),
        },
      });

      logger.error('Failed to process webhook', {
        webhookEventId,
        eventType: webhookEvent.eventType,
        error: error.message,
        stack: error.stack,
      });

      throw error;
    }
  }

  /**
   * Handle payment.authorized
   */
  private async handlePaymentAuthorized(paymentData: any) {
    await prisma.payment.updateMany({
      where: { razorpayPaymentId: paymentData.id },
      data: {
        status: 'authorized',
        method: paymentData.method,
      },
    });

    logger.info('Payment authorized webhook processed', {
      paymentId: paymentData.id,
      amount: paymentData.amount,
    });
  }

  /**
   * Handle payment.captured
   */
  private async handlePaymentCaptured(paymentData: any) {
    const payment = await prisma.payment.findFirst({
      where: { razorpayPaymentId: paymentData.id },
    });

    if (!payment) {
      logger.warn('Payment not found for captured webhook', {
        razorpayPaymentId: paymentData.id,
      });
      return;
    }

    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: 'captured',
        capturedAt: new Date(paymentData.captured_at * 1000),
        method: paymentData.method,
      },
    });

    // Update order status
    await prisma.order.update({
      where: { id: payment.orderId },
      data: { status: 'captured' },
    });

    logger.info('Payment captured webhook processed', {
      paymentId: paymentData.id,
      amount: paymentData.amount,
    });
  }

  /**
   * Handle payment.failed
   */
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

    logger.info('Payment failed webhook processed', {
      paymentId: paymentData.id,
      errorCode: paymentData.error_code,
    });
  }

  /**
   * Handle order.paid
   */
  private async handleOrderPaid(orderData: any) {
    const order = await prisma.order.findFirst({
      where: { orderId: orderData.id },
    });

    if (!order) {
      logger.warn('Order not found for paid webhook', {
        razorpayOrderId: orderData.id,
      });
      return;
    }

    await prisma.order.update({
      where: { id: order.id },
      data: { status: 'paid' },
    });

    logger.info('Order paid webhook processed', {
      orderId: orderData.id,
      amount: orderData.amount,
    });
  }

  /**
   * Handle refund.created
   */
  private async handleRefundCreated(refundData: any) {
    logger.info('Refund created webhook received', {
      refundId: refundData.id,
      paymentId: refundData.payment_id,
      amount: refundData.amount,
    });

    // Update refund status if exists
    await prisma.refund.updateMany({
      where: { razorpayRefundId: refundData.id },
      data: { status: 'processing' },
    });
  }

  /**
   * Handle refund.processed
   */
  private async handleRefundProcessed(refundData: any) {
    const refund = await prisma.refund.findFirst({
      where: { razorpayRefundId: refundData.id },
      include: { payment: true },
    });

    if (!refund) {
      logger.warn('Refund not found for processed webhook', {
        razorpayRefundId: refundData.id,
      });
      return;
    }

    // Update refund status
    await prisma.refund.update({
      where: { id: refund.id },
      data: {
        status: 'processed',
        processedAt: new Date(),
      },
    });

    // Update payment status
    const totalRefunded = await prisma.refund.aggregate({
      where: {
        paymentId: refund.paymentId,
        status: 'processed',
      },
      _sum: { amountPaise: true },
    });

    const totalRefundedAmount = totalRefunded._sum.amountPaise || 0;

    if (totalRefundedAmount >= refund.payment.amountPaise) {
      await prisma.payment.update({
        where: { id: refund.paymentId },
        data: { status: 'refunded' },
      });
    } else {
      await prisma.payment.update({
        where: { id: refund.paymentId },
        data: { status: 'partial_refund' },
      });
    }

    logger.info('Refund processed webhook handled', {
      refundId: refundData.id,
      amount: refundData.amount,
    });
  }

  /**
   * Handle refund.failed
   */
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

    logger.info('Refund failed webhook handled', {
      refundId: refundData.id,
      errorCode: refundData.error_code,
    });
  }

  /**
   * Handle refund.speed_changed
   */
  private async handleRefundSpeedChanged(refundData: any) {
    logger.info('Refund speed changed', {
      refundId: refundData.id,
      speed: refundData.speed_processed,
    });

    await prisma.refund.updateMany({
      where: { razorpayRefundId: refundData.id },
      data: {
        notes: {
          speed: refundData.speed_processed,
        },
      },
    });
  }

  /**
   * Handle settlement.processed
   */
  private async handleSettlementProcessed(settlementData: any) {
    logger.info('Settlement processed webhook received', {
      settlementId: settlementData.id,
      amount: settlementData.amount,
      utr: settlementData.utr,
    });

    // Create or update settlement record
    await prisma.settlement.upsert({
      where: { settlementId: settlementData.id },
      create: {
        settlementId: settlementData.id,
        amountPaise: settlementData.amount,
        feePaise: settlementData.fees || 0,
        taxPaise: settlementData.tax || 0,
        netPaise: settlementData.amount - (settlementData.fees || 0) - (settlementData.tax || 0),
        currency: settlementData.currency || 'INR',
        status: 'completed',
        settlementDate: new Date(settlementData.created_at * 1000),
        utr: settlementData.utr,
        metadata: settlementData,
      },
      update: {
        status: 'completed',
        utr: settlementData.utr,
        metadata: settlementData,
      },
    });
  }

  /**
   * Handle payout.processed
   */
  private async handlePayoutProcessed(payoutData: any) {
    logger.info('Payout processed webhook received', {
      payoutId: payoutData.id,
      amount: payoutData.amount,
      utr: payoutData.utr,
    });

    await prisma.payout.upsert({
      where: { payoutId: payoutData.id },
      create: {
        payoutId: payoutData.id,
        vendorId: payoutData.fund_account?.contact_id || '',
        vendorName: payoutData.fund_account?.name || '',
        amountPaise: payoutData.amount,
        currency: payoutData.currency || 'INR',
        status: 'processed',
        accountNumber: payoutData.fund_account?.bank_account?.account_number || '',
        ifscCode: payoutData.fund_account?.bank_account?.ifsc || '',
        bankName: payoutData.fund_account?.bank_account?.bank_name || '',
        utr: payoutData.utr,
        initiatedAt: new Date(payoutData.created_at * 1000),
        completedAt: new Date(),
        metadata: payoutData,
      },
      update: {
        status: 'processed',
        utr: payoutData.utr,
        completedAt: new Date(),
        metadata: payoutData,
      },
    });
  }

  /**
   * Handle payout.reversed
   */
  private async handlePayoutReversed(payoutData: any) {
    logger.info('Payout reversed webhook received', {
      payoutId: payoutData.id,
    });

    await prisma.payout.updateMany({
      where: { payoutId: payoutData.id },
      data: {
        status: 'reversed',
        metadata: payoutData,
      },
    });
  }

  /**
   * Handle payout.failed
   */
  private async handlePayoutFailed(payoutData: any) {
    logger.info('Payout failed webhook received', {
      payoutId: payoutData.id,
      errorCode: payoutData.error?.code,
    });

    await prisma.payout.updateMany({
      where: { payoutId: payoutData.id },
      data: {
        status: 'failed',
        failedAt: new Date(),
        errorCode: payoutData.error?.code,
        errorDescription: payoutData.error?.description,
        metadata: payoutData,
      },
    });
  }

  /**
   * Get webhook metrics
   */
  getMetrics() {
    const avgProcessingTime =
      this.metrics.processingTimeMs.length > 0
        ? this.metrics.processingTimeMs.reduce((a, b) => a + b, 0) /
          this.metrics.processingTimeMs.length
        : 0;

    return {
      received: this.metrics.received,
      processed: this.metrics.processed,
      failed: this.metrics.failed,
      duplicates: this.metrics.duplicates,
      avgProcessingTimeMs: Math.round(avgProcessingTime),
      successRate:
        this.metrics.processed > 0
          ? (this.metrics.processed / (this.metrics.processed + this.metrics.failed)) * 100
          : 0,
    };
  }

  /**
   * Reset metrics (for testing)
   */
  resetMetrics() {
    this.metrics = {
      received: 0,
      processed: 0,
      failed: 0,
      duplicates: 0,
      processingTimeMs: [],
    };
  }
}
