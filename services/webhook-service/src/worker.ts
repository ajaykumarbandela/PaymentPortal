import { Worker } from 'bullmq';
import Redis from 'ioredis';
import dotenv from 'dotenv';
import { logger } from '@extrahand/shared';
import { WebhookService } from './services/webhook.service';

dotenv.config();

const redis = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  maxRetriesPerRequest: null,
});

const webhookService = new WebhookService();

const worker = new Worker(
  'webhooks',
  async (job) => {
    logger.info('Processing webhook job', { jobId: job.id, event: job.data.event });
    await webhookService.processWebhookEvent(job.data.eventId);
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

worker.on('completed', (job) => {
  logger.info('Webhook job completed', { jobId: job.id });
});

worker.on('failed', (job, err) => {
  logger.error('Webhook job failed', { jobId: job?.id, error: err.message });
});

logger.info('Webhook worker started');
