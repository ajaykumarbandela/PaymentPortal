import { PrismaClient } from '@prisma/client';
import { logger } from '@extrahand/shared';
import { 
  GetDashboardStatsRequest, 
  GetChartDataRequest, 
  GetKpiRequest, 
  GenerateReportRequest 
} from '../dtos/report.dto';

const prisma = new PrismaClient();

export class ReportService {
  /**
   * Get dashboard statistics
   */
  async getDashboardStats(query: GetDashboardStatsRequest) {
    const where: any = {};
    
    if (query.startDate || query.endDate) {
      where.createdAt = {};
      if (query.startDate) where.createdAt.gte = new Date(query.startDate);
      if (query.endDate) where.createdAt.lte = new Date(query.endDate);
    }

    // Get total payments
    const [totalPayments, capturedPayments, totalAmountResult, feeResult] = await Promise.all([
      prisma.payment.count({ where }),
      prisma.payment.count({ where: { ...where, status: 'captured' } }),
      prisma.payment.aggregate({
        where: { ...where, status: 'captured' },
        _sum: { amountPaise: true },
      }),
      prisma.paymentFee.aggregate({
        _sum: {
          razorpayFeePaise: true,
          gstPaise: true,
          totalFeePaise: true,
        },
      }),
    ]);

    // Get refund statistics
    const refundResult = await prisma.refund.aggregate({
      where: { status: 'processed' },
      _sum: { amountPaise: true },
      _count: true,
    });

    // Calculate success rate
    const successRate = totalPayments > 0 ? capturedPayments / totalPayments : 0;

    return {
      totalPayments,
      capturedPayments,
      totalRevenue: totalAmountResult._sum.amountPaise || 0,
      totalFees: feeResult._sum.totalFeePaise || 0,
      totalRefunds: refundResult._sum.amountPaise || 0,
      refundCount: refundResult._count,
      successRate,
      avgTransactionValue: capturedPayments > 0 ? 
        (totalAmountResult._sum.amountPaise || 0) / capturedPayments : 0,
    };
  }

  /**
   * Get chart data for visualization
   */
  async getChartData(query: GetChartDataRequest) {
    const startDate = new Date(query.startDate);
    const endDate = new Date(query.endDate);
    
    // Generate time series data based on groupBy
    let groupByClause = '';
    let dateFormat = '';
    
    switch (query.groupBy) {
      case 'hour':
        groupByClause = 'DATE_TRUNC(\'hour\', "createdAt")';
        dateFormat = 'YYYY-MM-DD HH24:00:00';
        break;
      case 'day':
        groupByClause = 'DATE("createdAt")';
        dateFormat = 'YYYY-MM-DD';
        break;
      case 'week':
        groupByClause = 'DATE_TRUNC(\'week\', "createdAt")';
        dateFormat = 'YYYY-MM-DD';
        break;
      case 'month':
        groupByClause = 'DATE_TRUNC(\'month\', "createdAt")';
        dateFormat = 'YYYY-MM';
        break;
    }

    // Raw SQL query for time series data
    const chartData = await prisma.$queryRawUnsafe(`
      SELECT 
        ${groupByClause} as date,
        COUNT(*) as count,
        SUM("amountPaise") as amount
      FROM "Payment"
      WHERE "status" = 'captured'
        AND "createdAt" >= $1
        AND "createdAt" <= $2
      GROUP BY ${groupByClause}
      ORDER BY date
    `, startDate, endDate);

    return chartData;
  }

  /**
   * Get specific KPI data
   */
  async getKpi(query: GetKpiRequest) {
    const startDate = new Date(query.startDate);
    const endDate = new Date(query.endDate);
    
    switch (query.kpi) {
      case 'revenue':
        const revenueResult = await prisma.payment.aggregate({
          where: {
            status: 'captured',
            createdAt: {
              gte: startDate,
              lte: endDate,
            },
          },
          _sum: { amountPaise: true },
        });
        return { value: revenueResult._sum.amountPaise || 0 };

      case 'transactions':
        const transactionCount = await prisma.payment.count({
          where: {
            status: 'captured',
            createdAt: {
              gte: startDate,
              lte: endDate,
            },
          },
        });
        return { value: transactionCount };

      case 'success_rate':
        const [total, captured] = await Promise.all([
          prisma.payment.count({
            where: {
              createdAt: {
                gte: startDate,
                lte: endDate,
              },
            },
          }),
          prisma.payment.count({
            where: {
              status: 'captured',
              createdAt: {
                gte: startDate,
                lte: endDate,
              },
            },
          }),
        ]);
        return { value: total > 0 ? captured / total : 0 };

      case 'refund_rate':
        const [capturedForRefund, refunded] = await Promise.all([
          prisma.payment.count({
            where: {
              status: 'captured',
              createdAt: {
                gte: startDate,
                lte: endDate,
              },
            },
          }),
          prisma.refund.count({
            where: {
              status: 'processed',
              createdAt: {
                gte: startDate,
                lte: endDate,
              },
            },
          }),
        ]);
        return { value: capturedForRefund > 0 ? refunded / capturedForRefund : 0 };

      default:
        throw new Error(`Unknown KPI: ${query.kpi}`);
    }
  }

  /**
   * Generate a report
   */
  async generateReport(query: GenerateReportRequest) {
    logger.info('Generating report', query);
    
    const startDate = new Date(query.startDate);
    const endDate = new Date(query.endDate);
    
    // Generate report content based on format
    let content = '';
    
    if (query.format === 'csv') {
      // Generate CSV content
      content = await this.generateCsvReport(startDate, endDate);
    } else if (query.format === 'json') {
      // Generate JSON content
      content = await this.generateJsonReport(startDate, endDate);
    } else {
      // Generate PDF content (placeholder)
      content = 'PDF report generation not implemented';
    }
    
    // Save report to database
    const report = await prisma.report.create({
      data: {
        type: query.type,
        format: query.format,
        startDate,
        endDate,
        content,
        status: 'generated',
      },
    });
    
    return report;
  }

  /**
   * Get report by ID
   */
  async getReportById(id: string) {
    return await prisma.report.findUnique({
      where: { id },
    });
  }

  /**
   * List reports with pagination
   */
  async listReports(options: {
    type?: string;
    status?: string;
    page: number;
    limit: number;
  }) {
    const where: any = {};
    if (options.type) where.type = options.type;
    if (options.status) where.status = options.status;

    const skip = (options.page - 1) * options.limit;

    const [reports, total] = await Promise.all([
      prisma.report.findMany({
        where,
        skip,
        take: options.limit,
        orderBy: {
          createdAt: 'desc',
        },
        select: {
          id: true,
          type: true,
          format: true,
          status: true,
          startDate: true,
          endDate: true,
          generatedAt: true,
          createdAt: true,
          metadata: true,
        },
      }),
      prisma.report.count({ where }),
    ]);

    return {
      reports,
      pagination: {
        page: options.page,
        limit: options.limit,
        total,
        pages: Math.ceil(total / options.limit),
      },
    };
  }

  /**
   * Generate CSV report
   */
  private async generateCsvReport(startDate: Date, endDate: Date): Promise<string> {
    // Get payment data
    const payments = await prisma.payment.findMany({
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
    });

    // Generate CSV
    const headers = ['Payment ID', 'Order ID', 'Amount', 'Date', 'Method', 'Customer Email'];
    const rows = payments.map((payment: any) => [
      payment.razorpayPaymentId,
      payment.order.orderId,
      (payment.amountPaise / 100).toFixed(2),
      payment.createdAt.toISOString(),
      payment.method,
      payment.order.customerId,
    ]);

    return [
      headers.join(','),
      ...rows.map((row: any) => row.join(','))
    ].join('\n');
  }

  /**
   * Generate JSON report
   */
  private async generateJsonReport(startDate: Date, endDate: Date): Promise<string> {
    // Get aggregated data
    const [payments, refunds, settlements] = await Promise.all([
      prisma.payment.findMany({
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
      }),
      prisma.refund.findMany({
        where: {
          status: 'processed',
          createdAt: {
            gte: startDate,
            lte: endDate,
          },
        },
      }),
      prisma.settlement.findMany({
        where: {
          status: 'completed',
          settlementDate: {
            gte: startDate,
            lte: endDate,
          },
        },
      }),
    ]);

    const reportData = {
      period: {
        start: startDate.toISOString(),
        end: endDate.toISOString(),
      },
      summary: {
        totalPayments: payments.length,
        totalPaymentAmount: payments.reduce((sum: number, p: any) => sum + p.amountPaise, 0),
        totalRefunds: refunds.length,
        totalRefundAmount: refunds.reduce((sum: number, r: any) => sum + r.amountPaise, 0),
        totalSettlements: settlements.length,
        totalSettlementAmount: settlements.reduce((sum: number, s: any) => sum + s.amountPaise, 0),
      },
      payments: payments.map((p: any) => ({
        id: p.razorpayPaymentId,
        orderId: p.order.orderId,
        amount: p.amountPaise,
        date: p.createdAt,
        method: p.method,
        fees: p.fees?.[0]?.totalFeePaise || 0,
      })),
      refunds: refunds.map((r: any) => ({
        id: r.razorpayRefundId,
        paymentId: r.paymentId,
        amount: r.amountPaise,
        date: r.createdAt,
      })),
      settlements: settlements.map((s: any) => ({
        id: s.settlementId,
        amount: s.amountPaise,
        date: s.settlementDate,
        utr: s.utr,
      })),
    };

    return JSON.stringify(reportData, null, 2);
  }
}