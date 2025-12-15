import { Worker, Queue, QueueScheduler } from 'bullmq';
import { PrismaClient } from '@prisma/client';
import { logger } from '@extrahand/shared';
import Redis from 'ioredis';
import * as path from 'path';
import * as fs from 'fs';
import { CSVGenerator } from '../utils/csv-generator';
import { PDFGenerator } from '../utils/pdf-generator';

const prisma = new PrismaClient();

// Redis connection
const redisConnection = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  password: process.env.REDIS_PASSWORD,
  maxRetriesPerRequest: null,
});

// Report queue
export const reportQueue = new Queue('reports', {
  connection: redisConnection,
});

// Queue scheduler for delayed/recurring jobs
const queueScheduler = new QueueScheduler('reports', {
  connection: redisConnection,
});

// Report worker
const reportWorker = new Worker(
  'reports',
  async (job) => {
    logger.info('Processing report job', { jobId: job.id, type: job.data.type });

    try {
      switch (job.data.type) {
        case 'daily_transactions':
          return await generateDailyTransactionsReport(job.data);
        
        case 'monthly_settlements':
          return await generateMonthlySettlementsReport(job.data);
        
        case 'gst_summary':
          return await generateGSTSummaryReport(job.data);
        
        case 'commission_summary':
          return await generateCommissionSummaryReport(job.data);
        
        case 'refund_summary':
          return await generateRefundSummaryReport(job.data);
        
        case 'payment_invoice':
          return await generatePaymentInvoice(job.data);
        
        default:
          throw new Error(`Unknown report type: ${job.data.type}`);
      }
    } catch (error) {
      logger.error('Error processing report job', { error, jobId: job.id });
      throw error;
    }
  },
  {
    connection: redisConnection,
    concurrency: 5,
  }
);

// Event listeners
reportWorker.on('completed', (job) => {
  logger.info('Report job completed', { jobId: job.id });
});

reportWorker.on('failed', (job, err) => {
  logger.error('Report job failed', { jobId: job?.id, error: err });
});

/**
 * Schedule recurring reports
 */
export async function scheduleRecurringReports() {
  logger.info('Scheduling recurring reports');

  // Daily transactions report - runs daily at 6 AM
  await reportQueue.add(
    'daily_transactions',
    {
      type: 'daily_transactions',
      recurring: true,
    },
    {
      repeat: {
        pattern: '0 6 * * *', // Every day at 6 AM
      },
    }
  );

  // Monthly settlements report - runs on 1st of every month at 8 AM
  await reportQueue.add(
    'monthly_settlements',
    {
      type: 'monthly_settlements',
      recurring: true,
    },
    {
      repeat: {
        pattern: '0 8 1 * *', // 1st of every month at 8 AM
      },
    }
  );

  // GST summary report - runs monthly on 5th at 9 AM
  await reportQueue.add(
    'gst_summary',
    {
      type: 'gst_summary',
      recurring: true,
    },
    {
      repeat: {
        pattern: '0 9 5 * *', // 5th of every month at 9 AM
      },
    }
  );

  logger.info('Recurring reports scheduled successfully');
}

/**
 * Generate daily transactions report
 */
async function generateDailyTransactionsReport(data: any) {
  const startDate = data.startDate ? new Date(data.startDate) : new Date();
  const endDate = data.endDate ? new Date(data.endDate) : new Date();

  if (!data.startDate) {
    // Default to yesterday
    startDate.setDate(startDate.getDate() - 1);
    startDate.setHours(0, 0, 0, 0);
    endDate.setDate(endDate.getDate() - 1);
    endDate.setHours(23, 59, 59, 999);
  }

  // Fetch transactions
  const transactions = await prisma.payment.findMany({
    where: {
      status: 'captured',
      createdAt: {
        gte: startDate,
        lte: endDate,
      },
    },
    include: {
      order: true,
      fees: true,
    },
    orderBy: {
      createdAt: 'desc',
    },
  });

  // Generate CSV
  const outputPath = path.join(
    '/tmp',
    `daily_transactions_${startDate.toISOString().split('T')[0]}.csv`
  );
  await CSVGenerator.generateDailyTransactions(transactions, outputPath);

  // Read file as buffer
  const fileBuffer = await CSVGenerator.readAsBuffer(outputPath);

  // Save report to database
  const report = await prisma.report.create({
    data: {
      type: 'daily_transactions',
      format: 'csv',
      startDate,
      endDate,
      content: fileBuffer.toString('base64'),
      status: 'generated',
      generatedAt: new Date(),
    },
  });

  // Cleanup temp file
  await CSVGenerator.cleanup(outputPath);

  return { reportId: report.id, recordCount: transactions.length };
}

/**
 * Generate monthly settlements report
 */
async function generateMonthlySettlementsReport(data: any) {
  const startDate = data.startDate ? new Date(data.startDate) : new Date();
  const endDate = data.endDate ? new Date(data.endDate) : new Date();

  if (!data.startDate) {
    // Default to last month
    startDate.setMonth(startDate.getMonth() - 1);
    startDate.setDate(1);
    startDate.setHours(0, 0, 0, 0);
    endDate.setDate(0);
    endDate.setHours(23, 59, 59, 999);
  }

  // Fetch settlements
  const settlements = await prisma.settlement.findMany({
    where: {
      status: 'completed',
      settlementDate: {
        gte: startDate,
        lte: endDate,
      },
    },
    orderBy: {
      settlementDate: 'desc',
    },
  });

  // Generate CSV
  const outputPath = path.join(
    '/tmp',
    `monthly_settlements_${startDate.toISOString().split('T')[0]}.csv`
  );
  await CSVGenerator.generateMonthlySettlements(settlements, outputPath);

  // Read file as buffer
  const fileBuffer = await CSVGenerator.readAsBuffer(outputPath);

  // Save report to database
  const report = await prisma.report.create({
    data: {
      type: 'monthly_settlements',
      format: 'csv',
      startDate,
      endDate,
      content: fileBuffer.toString('base64'),
      status: 'generated',
      generatedAt: new Date(),
    },
  });

  // Cleanup temp file
  await CSVGenerator.cleanup(outputPath);

  return { reportId: report.id, recordCount: settlements.length };
}

/**
 * Generate GST summary report
 */
async function generateGSTSummaryReport(data: any) {
  const startDate = data.startDate ? new Date(data.startDate) : new Date();
  const endDate = data.endDate ? new Date(data.endDate) : new Date();

  if (!data.startDate) {
    // Default to last month
    startDate.setMonth(startDate.getMonth() - 1);
    startDate.setDate(1);
    startDate.setHours(0, 0, 0, 0);
    endDate.setDate(0);
    endDate.setHours(23, 59, 59, 999);
  }

  // Aggregate GST data by period
  const gstData = await prisma.$queryRaw`
    SELECT 
      DATE_TRUNC('month', "createdAt") as period,
      COUNT(*) as "transactionCount",
      SUM(pf."razorpayFeePaise") as "taxableAmountPaise",
      SUM(pf."cgstPaise") as "cgstPaise",
      SUM(pf."sgstPaise") as "sgstPaise",
      SUM(pf."igstPaise") as "igstPaise",
      SUM(pf."gstPaise") as "totalGSTAmountPaise"
    FROM "Payment" p
    LEFT JOIN "PaymentFee" pf ON p.id = pf."paymentId"
    WHERE p.status = 'captured'
      AND p."createdAt" >= ${startDate}
      AND p."createdAt" <= ${endDate}
    GROUP BY DATE_TRUNC('month', "createdAt")
    ORDER BY period DESC
  `;

  // Generate CSV
  const outputPath = path.join(
    '/tmp',
    `gst_summary_${startDate.toISOString().split('T')[0]}.csv`
  );
  await CSVGenerator.generateGSTSummary(gstData as any[], outputPath);

  // Read file as buffer
  const fileBuffer = await CSVGenerator.readAsBuffer(outputPath);

  // Save report to database
  const report = await prisma.report.create({
    data: {
      type: 'gst_summary',
      format: 'csv',
      startDate,
      endDate,
      content: fileBuffer.toString('base64'),
      status: 'generated',
      generatedAt: new Date(),
    },
  });

  // Cleanup temp file
  await CSVGenerator.cleanup(outputPath);

  return { reportId: report.id, recordCount: (gstData as any[]).length };
}

/**
 * Generate commission summary report
 */
async function generateCommissionSummaryReport(data: any) {
  const startDate = data.startDate ? new Date(data.startDate) : new Date();
  const endDate = data.endDate ? new Date(data.endDate) : new Date();

  if (!data.startDate) {
    // Default to last month
    startDate.setMonth(startDate.getMonth() - 1);
    startDate.setDate(1);
    startDate.setHours(0, 0, 0, 0);
    endDate.setDate(0);
    endDate.setHours(23, 59, 59, 999);
  }

  // Aggregate commission data
  const commissionData = await prisma.$queryRaw`
    SELECT 
      DATE(p."createdAt") as date,
      COUNT(*) as count,
      SUM(p."amountPaise") as "totalAmountPaise",
      SUM(pf."platformFeePaise") as "platformFeePaise",
      SUM(pf."razorpayFeePaise") as "gatewayFeePaise",
      SUM(pf."gstPaise") as "gstPaise",
      SUM(pf."totalFeePaise") as "netCommissionPaise"
    FROM "Payment" p
    LEFT JOIN "PaymentFee" pf ON p.id = pf."paymentId"
    WHERE p.status = 'captured'
      AND p."createdAt" >= ${startDate}
      AND p."createdAt" <= ${endDate}
    GROUP BY DATE(p."createdAt")
    ORDER BY date DESC
  `;

  // Generate CSV
  const outputPath = path.join(
    '/tmp',
    `commission_summary_${startDate.toISOString().split('T')[0]}.csv`
  );
  await CSVGenerator.generateCommissionSummary(commissionData as any[], outputPath);

  // Read file as buffer
  const fileBuffer = await CSVGenerator.readAsBuffer(outputPath);

  // Save report to database
  const report = await prisma.report.create({
    data: {
      type: 'commission_summary',
      format: 'csv',
      startDate,
      endDate,
      content: fileBuffer.toString('base64'),
      status: 'generated',
      generatedAt: new Date(),
    },
  });

  // Cleanup temp file
  await CSVGenerator.cleanup(outputPath);

  return { reportId: report.id, recordCount: (commissionData as any[]).length };
}

/**
 * Generate refund summary report
 */
async function generateRefundSummaryReport(data: any) {
  const startDate = data.startDate ? new Date(data.startDate) : new Date();
  const endDate = data.endDate ? new Date(data.endDate) : new Date();

  if (!data.startDate) {
    // Default to last month
    startDate.setMonth(startDate.getMonth() - 1);
    startDate.setDate(1);
    startDate.setHours(0, 0, 0, 0);
    endDate.setDate(0);
    endDate.setHours(23, 59, 59, 999);
  }

  // Fetch refunds
  const refunds = await prisma.refund.findMany({
    where: {
      status: 'processed',
      createdAt: {
        gte: startDate,
        lte: endDate,
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
  });

  // Generate CSV
  const outputPath = path.join(
    '/tmp',
    `refund_summary_${startDate.toISOString().split('T')[0]}.csv`
  );
  await CSVGenerator.generateRefundSummary(refunds, outputPath);

  // Read file as buffer
  const fileBuffer = await CSVGenerator.readAsBuffer(outputPath);

  // Save report to database
  const report = await prisma.report.create({
    data: {
      type: 'refund_summary',
      format: 'csv',
      startDate,
      endDate,
      content: fileBuffer.toString('base64'),
      status: 'generated',
      generatedAt: new Date(),
    },
  });

  // Cleanup temp file
  await CSVGenerator.cleanup(outputPath);

  return { reportId: report.id, recordCount: refunds.length };
}

/**
 * Generate payment invoice PDF
 */
async function generatePaymentInvoice(data: any) {
  const { paymentId } = data;

  // Fetch payment details
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: {
      order: true,
      fees: true,
      items: true,
    },
  });

  if (!payment) {
    throw new Error(`Payment not found: ${paymentId}`);
  }

  // Generate invoice PDF
  const invoiceData = {
    invoiceNumber: `INV-${payment.razorpayPaymentId}`,
    date: payment.createdAt,
    payment: {
      id: payment.id,
      razorpayPaymentId: payment.razorpayPaymentId,
      amountPaise: payment.amountPaise,
      method: payment.method,
      status: payment.status,
      createdAt: payment.createdAt,
    },
    order: {
      orderId: payment.order.orderId,
      customerId: payment.order.customerId,
      description: payment.order.description,
    },
    fees: payment.fees[0],
    items: payment.items?.map(item => ({
      description: item.description,
      quantity: item.quantity,
      unitPrice: item.unitPricePaise,
      total: item.totalPaise,
    })),
  };

  const pdfBuffer = await PDFGenerator.generateInvoice(invoiceData);

  // Save invoice to database
  const report = await prisma.report.create({
    data: {
      type: 'payment_invoice',
      format: 'pdf',
      content: pdfBuffer.toString('base64'),
      status: 'generated',
      generatedAt: new Date(),
      metadata: {
        paymentId: payment.id,
        invoiceNumber: invoiceData.invoiceNumber,
      },
    },
  });

  return { reportId: report.id, invoiceNumber: invoiceData.invoiceNumber };
}

/**
 * Queue a report generation job
 */
export async function queueReportGeneration(reportType: string, options: any) {
  const job = await reportQueue.add(reportType, {
    type: reportType,
    ...options,
  });

  logger.info('Report generation job queued', { jobId: job.id, reportType });
  return job.id;
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM signal received, closing report worker');
  await reportWorker.close();
  await queueScheduler.close();
  await redisConnection.quit();
});
