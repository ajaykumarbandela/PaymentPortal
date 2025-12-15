import { Worker } from 'bullmq';
import Redis from 'ioredis';
import dotenv from 'dotenv';
import { logger } from '@extrahand/shared';
import { WebhookService } from './services/webhook.service.enhanced';
import { ReconciliationService } from './services/reconciliation.service';

dotenv.config();

const redis = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  maxRetriesPerRequest: null,
});

const webhookService = new WebhookService();
const reconciliationService = new ReconciliationService();

/**
 * Webhook processing worker
 */
const webhookWorker = new Worker(
  'webhooks',
  async (job) => {
    const { webhookEventId, event } = job.data;

    logger.info('Processing webhook job', {
      jobId: job.id,
      webhookEventId,
      event,
      attempt: job.attemptsMade + 1,
    });

    await webhookService.processWebhookEvent(webhookEventId);
  },
  {
    connection: redis,
    concurrency: 10,
    limiter: {
      max: 100,
      duration: 60000, // 100 jobs per minute
    },
  }
);

webhookWorker.on('completed', (job) => {
  logger.info('Webhook job completed', {
    jobId: job.id,
    webhookEventId: job.data.webhookEventId,
    processingTime: job.processedOn ? Date.now() - job.processedOn : 0,
  });
});

webhookWorker.on('failed', (job, err) => {
  logger.error('Webhook job failed', {
    jobId: job?.id,
    webhookEventId: job?.data?.webhookEventId,
    error: err.message,
    attempt: job?.attemptsMade,
  });
});

webhookWorker.on('error', (err) => {
  logger.error('Webhook worker error', { error: err.message });
});

/**
 * Reconciliation worker
 */
const reconciliationWorker = new Worker(
  'reconciliation',
  async (job) => {
    logger.info('Processing reconciliation job', {
      jobId: job.id,
      jobName: job.name,
    });

    switch (job.name) {
      case 'daily-reconciliation':
        await reconciliationService.runDailyReconciliation();
        break;

      case 'payment-reconciliation':
        await reconciliationService.reconcilePayments(
          job.data.date ? new Date(job.data.date) : new Date()
        );
        break;

      case 'settlement-reconciliation':
        await reconciliationService.reconcileSettlements(
          job.data.date ? new Date(job.data.date) : new Date()
        );
        break;

      case 'payout-reconciliation':
        await reconciliationService.reconcilePayouts(
          job.data.date ? new Date(job.data.date) : new Date()
        );
        break;

      default:
        logger.warn('Unknown reconciliation job', { jobName: job.name });
    }
  },
  {
    connection: redis,
    concurrency: 1, // Process one at a time
  }
);

reconciliationWorker.on('completed', (job) => {
  logger.info('Reconciliation job completed', {
    jobId: job.id,
    jobName: job.name,
    processingTime: job.processedOn ? Date.now() - job.processedOn : 0,
  });
});

reconciliationWorker.on('failed', (job, err) => {
  logger.error('Reconciliation job failed', {
    jobId: job?.id,
    jobName: job?.name,
    error: err.message,
  });
});

// Schedule daily reconciliation on startup
reconciliationService.scheduleDailyReconciliation().then(() => {
  logger.info('Reconciliation cron job scheduled');
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, closing workers...');
  await webhookWorker.close();
  await reconciliationWorker.close();
  process.exit(0);
});

logger.info('Workers started', {
  webhookConcurrency: 10,
  reconciliationConcurrency: 1,
});
