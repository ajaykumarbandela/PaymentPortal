import { PrismaClient } from '@prisma/client';
import { logger, SettlementStatus } from '@extrahand/shared';
import { GetSettlementsQuery, ExportSettlementsRequest } from '../dtos/settlement.dto';
import { RazorpayGateway } from '../gateways/razorpay.gateway';

const prisma = new PrismaClient();

export class SettlementService {
  private razorpayGateway: RazorpayGateway;

  constructor() {
    this.razorpayGateway = new RazorpayGateway();
  }

  /**
   * List settlements with filters and pagination
   */
  async listSettlements(query: GetSettlementsQuery) {
    const { page, limit, status, fromDate, toDate, sortBy, sortOrder } = query;

    const where: any = {};
    
    if (status) where.status = status;
    
    if (fromDate || toDate) {
      where.settlementDate = {};
      if (fromDate) where.settlementDate.gte = new Date(fromDate);
      if (toDate) where.settlementDate.lte = new Date(toDate);
    }

    const [settlements, total] = await Promise.all([
      prisma.settlement.findMany({
        where,
        include: {
          items: true,
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { 
          [sortBy || 'createdAt']: sortOrder || 'desc' 
        },
      }),
      prisma.settlement.count({ where }),
    ]);

    return {
      data: settlements,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get settlement by ID
   */
  async getSettlementById(settlementId: string) {
    const settlement = await prisma.settlement.findUnique({
      where: { id: settlementId },
      include: {
        items: {
          include: {
            payment: true,
          }
        },
      },
    });

    if (!settlement) {
      throw new Error('Settlement not found');
    }

    return settlement;
  }

  /**
   * Reconcile settlements for a specific date
   */
  async reconcileSettlements(date: Date) {
    logger.info('Starting settlement reconciliation', { date });

    // Fetch settlements from Razorpay
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const razorpaySettlements = await this.razorpayGateway.fetchSettlements({
      from: Math.floor(startOfDay.getTime() / 1000),
      to: Math.floor(endOfDay.getTime() / 1000),
      count: 100,
    });

    // Process each settlement
    const processedSettlements = [];
    for (const settlement of razorpaySettlements.items || []) {
      try {
        // Upsert settlement record
        const dbSettlement = await prisma.settlement.upsert({
          where: { settlementId: settlement.id },
          create: {
            settlementId: settlement.id,
            amountPaise: settlement.amount,
            feePaise: settlement.fees || 0,
            taxPaise: settlement.tax || 0,
            netPaise: settlement.amount - (settlement.fees || 0) - (settlement.tax || 0),
            currency: settlement.currency || 'INR',
            status: 'completed',
            settlementDate: new Date(settlement.created_at * 1000),
            utr: settlement.utr,
            metadata: settlement,
          },
          update: {
            status: 'completed',
            utr: settlement.utr,
            metadata: settlement,
          },
        });

        processedSettlements.push(dbSettlement);
        logger.info('Settlement processed', { settlementId: settlement.id });
      } catch (error) {
        logger.error('Failed to process settlement', { 
          settlementId: settlement.id, 
          error: (error as Error).message 
        });
      }
    }

    return {
      date: date.toISOString(),
      processedCount: processedSettlements.length,
      totalAmount: processedSettlements.reduce((sum, s) => sum + s.amountPaise, 0),
    };
  }

  /**
   * Export settlements data
   */
  async exportSettlements(query: ExportSettlementsRequest) {
    const where: any = {};
    
    if (query.fromDate || query.toDate) {
      where.settlementDate = {};
      if (query.fromDate) where.settlementDate.gte = new Date(query.fromDate);
      if (query.toDate) where.settlementDate.lte = new Date(query.toDate);
    }

    const settlements = await prisma.settlement.findMany({
      where,
      orderBy: { settlementDate: 'desc' },
    });

    if (query.format === 'csv') {
      // Convert to CSV format
      const headers = ['Settlement ID', 'Amount', 'Fee', 'Tax', 'Net Amount', 'Status', 'Date', 'UTR'];
      const rows = settlements.map((s: any) => [
        s.settlementId,
        (s.amountPaise / 100).toFixed(2),
        (s.feePaise / 100).toFixed(2),
        (s.taxPaise / 100).toFixed(2),
        (s.netPaise / 100).toFixed(2),
        s.status,
        s.settlementDate.toISOString(),
        s.utr || '',
      ]);
      
      const csv = [
        headers.join(','),
        ...rows.map((row: any) => row.join(','))
      ].join('\n');
      
      return csv;
    } else {
      // Return as JSON
      return JSON.stringify(settlements, null, 2);
    }
  }
}