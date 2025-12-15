import { PrismaClient } from '@prisma/client';
import { logger } from '@extrahand/shared';
import { RazorpayGatewayAdapter } from '@extrahand/gateway-adapter';
import { Queue } from 'bullmq';
import Redis from 'ioredis';

const prisma = new PrismaClient();

interface ReconciliationReport {
  date: string;
  totalPayments: number;
  totalSettlements: number;
  matchedCount: number;
  mismatchCount: number;
  missingInDb: string[];
  missingInRazorpay: string[];
  amountMismatches: Array<{
    paymentId: string;
    dbAmount: number;
    razorpayAmount: number;
    difference: number;
  }>;
}

export class ReconciliationService {
  private gatewayAdapter: RazorpayGatewayAdapter;
  private reconciliationQueue: Queue;

  constructor() {
    this.gatewayAdapter = new RazorpayGatewayAdapter({
      keyId: process.env.RAZORPAY_KEY_ID!,
      keySecret: process.env.RAZORPAY_KEY_SECRET!,
    });

    const redis = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
      maxRetriesPerRequest: null,
    });

    this.reconciliationQueue = new Queue('reconciliation', { connection: redis });
  }

  /**
   * Daily settlement reconciliation
   * Compares settlements from Razorpay with our database
   */
  async reconcileSettlements(date: Date): Promise<ReconciliationReport> {
    logger.info('Starting settlement reconciliation', { date });

    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    // Fetch settlements from Razorpay
    const razorpaySettlements = await this.gatewayAdapter.fetchSettlements({
      from: Math.floor(startOfDay.getTime() / 1000),
      to: Math.floor(endOfDay.getTime() / 1000),
      count: 100,
    });

    // Fetch settlements from database
    const dbSettlements = await prisma.settlement.findMany({
      where: {
        settlementDate: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
    });

    const report: ReconciliationReport = {
      date: date.toISOString().split('T')[0],
      totalPayments: 0,
      totalSettlements: razorpaySettlements.items?.length || 0,
      matchedCount: 0,
      mismatchCount: 0,
      missingInDb: [],
      missingInRazorpay: [],
      amountMismatches: [],
    };

    const dbSettlementMap = new Map(
      dbSettlements.map((s) => [s.settlementId, s])
    );

    const razorpaySettlementMap = new Map(
      (razorpaySettlements.items || []).map((s: any) => [s.id, s])
    );

    // Check for settlements in Razorpay but missing in DB
    for (const [settlementId, rzpSettlement] of razorpaySettlementMap) {
      if (!dbSettlementMap.has(settlementId)) {
        report.missingInDb.push(settlementId);
        logger.warn('Settlement missing in database', {
          settlementId,
          amount: rzpSettlement.amount,
        });
      } else {
        const dbSettlement = dbSettlementMap.get(settlementId)!;
        
        // Check for amount mismatch
        if (dbSettlement.amountPaise !== rzpSettlement.amount) {
          report.amountMismatches.push({
            paymentId: settlementId,
            dbAmount: dbSettlement.amountPaise,
            razorpayAmount: rzpSettlement.amount,
            difference: dbSettlement.amountPaise - rzpSettlement.amount,
          });
          report.mismatchCount++;
        } else {
          report.matchedCount++;
        }
      }
    }

    // Check for settlements in DB but missing in Razorpay
    for (const [settlementId] of dbSettlementMap) {
      if (!razorpaySettlementMap.has(settlementId)) {
        report.missingInRazorpay.push(settlementId);
        logger.warn('Settlement missing in Razorpay', { settlementId });
      }
    }

    // Store reconciliation report
    await prisma.auditLog.create({
      data: {
        userId: 'system',
        action: 'reconciliation',
        resource: 'settlements',
        resourceId: report.date,
        changes: report,
        ipAddress: 'cron',
        userAgent: 'reconciliation-job',
      },
    });

    logger.info('Settlement reconciliation completed', report);

    return report;
  }

  /**
   * Daily payment reconciliation
   * Verifies all captured payments match Razorpay records
   */
  async reconcilePayments(date: Date): Promise<ReconciliationReport> {
    logger.info('Starting payment reconciliation', { date });

    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    // Fetch captured payments from database
    const dbPayments = await prisma.payment.findMany({
      where: {
        status: 'captured',
        capturedAt: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
    });

    const report: ReconciliationReport = {
      date: date.toISOString().split('T')[0],
      totalPayments: dbPayments.length,
      totalSettlements: 0,
      matchedCount: 0,
      mismatchCount: 0,
      missingInDb: [],
      missingInRazorpay: [],
      amountMismatches: [],
    };

    // Verify each payment with Razorpay
    for (const payment of dbPayments) {
      try {
        const razorpayPayment = await this.gatewayAdapter.fetchPayment({
          paymentId: payment.razorpayPaymentId!,
        });

        if (razorpayPayment.status === 'captured') {
          if (razorpayPayment.amount === payment.amountPaise) {
            report.matchedCount++;
          } else {
            report.amountMismatches.push({
              paymentId: payment.id,
              dbAmount: payment.amountPaise,
              razorpayAmount: razorpayPayment.amount,
              difference: payment.amountPaise - razorpayPayment.amount,
            });
            report.mismatchCount++;
          }
        } else {
          logger.warn('Payment status mismatch', {
            paymentId: payment.id,
            dbStatus: payment.status,
            razorpayStatus: razorpayPayment.status,
          });
        }
      } catch (error: any) {
        logger.error('Failed to fetch payment from Razorpay', {
          paymentId: payment.id,
          razorpayPaymentId: payment.razorpayPaymentId,
          error: error.message,
        });
        report.missingInRazorpay.push(payment.razorpayPaymentId!);
      }
    }

    // Store reconciliation report
    await prisma.auditLog.create({
      data: {
        userId: 'system',
        action: 'reconciliation',
        resource: 'payments',
        resourceId: report.date,
        changes: report,
        ipAddress: 'cron',
        userAgent: 'reconciliation-job',
      },
    });

    logger.info('Payment reconciliation completed', report);

    return report;
  }

  /**
   * Payout reconciliation
   * Matches payouts with settlements
   */
  async reconcilePayouts(date: Date): Promise<ReconciliationReport> {
    logger.info('Starting payout reconciliation', { date });

    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    // Fetch payouts from Razorpay
    const razorpayPayouts = await this.gatewayAdapter.fetchPayouts({
      from: Math.floor(startOfDay.getTime() / 1000),
      to: Math.floor(endOfDay.getTime() / 1000),
      count: 100,
    });

    // Fetch payouts from database
    const dbPayouts = await prisma.payout.findMany({
      where: {
        initiatedAt: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
    });

    const report: ReconciliationReport = {
      date: date.toISOString().split('T')[0],
      totalPayments: razorpayPayouts.items?.length || 0,
      totalSettlements: dbPayouts.length,
      matchedCount: 0,
      mismatchCount: 0,
      missingInDb: [],
      missingInRazorpay: [],
      amountMismatches: [],
    };

    const dbPayoutMap = new Map(dbPayouts.map((p) => [p.payoutId, p]));

    // Check payouts from Razorpay
    for (const rzpPayout of razorpayPayouts.items || []) {
      if (!dbPayoutMap.has(rzpPayout.id)) {
        report.missingInDb.push(rzpPayout.id);
        logger.warn('Payout missing in database', {
          payoutId: rzpPayout.id,
          amount: rzpPayout.amount,
        });
      } else {
        const dbPayout = dbPayoutMap.get(rzpPayout.id)!;
        
        if (dbPayout.amountPaise !== rzpPayout.amount) {
          report.amountMismatches.push({
            paymentId: rzpPayout.id,
            dbAmount: dbPayout.amountPaise,
            razorpayAmount: rzpPayout.amount,
            difference: dbPayout.amountPaise - rzpPayout.amount,
          });
          report.mismatchCount++;
        } else {
          report.matchedCount++;
        }
      }
    }

    // Store reconciliation report
    await prisma.auditLog.create({
      data: {
        userId: 'system',
        action: 'reconciliation',
        resource: 'payouts',
        resourceId: report.date,
        changes: report,
        ipAddress: 'cron',
        userAgent: 'reconciliation-job',
      },
    });

    logger.info('Payout reconciliation completed', report);

    return report;
  }

  /**
   * Comprehensive daily reconciliation
   * Runs all reconciliation checks
   */
  async runDailyReconciliation(date?: Date): Promise<{
    payments: ReconciliationReport;
    settlements: ReconciliationReport;
    payouts: ReconciliationReport;
  }> {
    const reconciliationDate = date || new Date(Date.now() - 86400000); // Yesterday

    logger.info('Starting daily reconciliation', { date: reconciliationDate });

    const [payments, settlements, payouts] = await Promise.all([
      this.reconcilePayments(reconciliationDate),
      this.reconcileSettlements(reconciliationDate),
      this.reconcilePayouts(reconciliationDate),
    ]);

    // Send alert if mismatches found
    if (
      payments.mismatchCount > 0 ||
      settlements.mismatchCount > 0 ||
      payouts.mismatchCount > 0
    ) {
      await this.sendReconciliationAlert({
        payments,
        settlements,
        payouts,
      });
    }

    return { payments, settlements, payouts };
  }

  /**
   * Send reconciliation alert
   */
  private async sendReconciliationAlert(reports: any) {
    logger.error('Reconciliation mismatches detected', {
      paymentMismatches: reports.payments.mismatchCount,
      settlementMismatches: reports.settlements.mismatchCount,
      payoutMismatches: reports.payouts.mismatchCount,
    });

    // In production, send email/Slack notification
    // await emailService.send({
    //   to: 'finance@extrahand.com',
    //   subject: 'Reconciliation Alert',
    //   body: JSON.stringify(reports, null, 2),
    // });
  }

  /**
   * Schedule daily reconciliation job
   */
  async scheduleDailyReconciliation() {
    // Add cron job to run at 2 AM daily
    await this.reconciliationQueue.add(
      'daily-reconciliation',
      {},
      {
        repeat: {
          pattern: '0 2 * * *', // 2 AM every day
        },
        jobId: 'daily-reconciliation',
      }
    );

    logger.info('Daily reconciliation scheduled');
  }
}
