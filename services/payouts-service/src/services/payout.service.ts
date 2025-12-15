import { PrismaClient } from '@prisma/client';
import { logger } from '@extrahand/shared';
import { 
  GetPayoutsQuery,
  CreatePayoutRequest,
  UpdatePayoutRequest,
  BulkPayoutRequest,
  CancelPayoutRequest
} from '../dtos/payout.dto';

const prisma = new PrismaClient();

export class PayoutService {
  /**
   * List payouts with filters and pagination
   */
  async listPayouts(query: GetPayoutsQuery) {
    const { page, limit, status, vendorId, fromDate, toDate, sortBy, sortOrder } = query;

    const where: any = {};
    
    if (status) where.status = status;
    if (vendorId) where.vendorId = vendorId;
    
    if (fromDate || toDate) {
      where.createdAt = {};
      if (fromDate) where.createdAt.gte = new Date(fromDate);
      if (toDate) where.createdAt.lte = new Date(toDate);
    }

    const [payouts, total] = await Promise.all([
      prisma.payout.findMany({
        where,
        include: {
          vendor: true,
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { 
          [sortBy || 'createdAt']: sortOrder || 'desc' 
        },
      }),
      prisma.payout.count({ where }),
    ]);

    return {
      data: payouts,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get payout by ID
   */
  async getPayoutById(payoutId: string) {
    const payout = await prisma.payout.findUnique({
      where: { id: payoutId },
      include: {
        vendor: true,
      },
    });

    if (!payout) {
      throw new Error('Payout not found');
    }

    return payout;
  }

  /**
   * Create a new payout
   */
  async createPayout(data: CreatePayoutRequest) {
    // Verify vendor exists
    const vendor = await prisma.vendor.findUnique({
      where: { id: data.vendorId },
    });

    if (!vendor) {
      throw new Error('Vendor not found');
    }

    // Create payout record
    const payout = await prisma.payout.create({
      data: {
        payoutId: `payout_${Date.now()}`,
        vendorId: data.vendorId,
        amountPaise: data.amountPaise,
        currency: data.currency,
        purpose: data.purpose,
        fundAccountId: data.fundAccountId,
        status: 'pending',
        notes: data.notes,
      },
    });

    logger.info('Payout created', { payoutId: payout.id, vendorId: data.vendorId, amount: data.amountPaise });
    return payout;
  }

  /**
   * Update payout
   */
  async updatePayout(payoutId: string, data: UpdatePayoutRequest) {
    const updateData: any = {};
    
    if (data.status) updateData.status = data.status;
    if (data.notes) updateData.notes = data.notes;
    if (data.metadata) updateData.metadata = data.metadata;

    const payout = await prisma.payout.update({
      where: { id: payoutId },
      data: updateData,
    });

    logger.info('Payout updated', { payoutId, status: data.status });
    return payout;
  }

  /**
   * Initiate bulk payouts
   */
  async createBulkPayouts(data: BulkPayoutRequest) {
    const results = [];
    
    for (const payoutData of data.payouts) {
      try {
        const payout = await this.createPayout(payoutData);
        results.push({ success: true, payout });
      } catch (error: any) {
        results.push({ success: false, error: error.message, data: payoutData });
      }
    }

    logger.info('Bulk payouts initiated', { totalCount: data.payouts.length, successCount: results.filter(r => r.success).length });
    return results;
  }

  /**
   * Cancel a payout
   */
  async cancelPayout(payoutId: string, data: CancelPayoutRequest) {
    const payout = await prisma.payout.findUnique({
      where: { id: payoutId },
    });

    if (!payout) {
      throw new Error('Payout not found');
    }

    // Can only cancel pending payouts
    if (payout.status !== 'pending') {
      throw new Error('Only pending payouts can be cancelled');
    }

    const updatedPayout = await prisma.payout.update({
      where: { id: payoutId },
      data: {
        status: 'cancelled',
        cancellationReason: data.reason,
        cancelledAt: new Date(),
      },
    });

    logger.info('Payout cancelled', { payoutId, reason: data.reason });
    return updatedPayout;
  }

  /**
   * Process payout with Razorpay
   * This would integrate with the actual Razorpay API in production
   */
  async processPayout(payoutId: string) {
    const payout = await prisma.payout.findUnique({
      where: { id: payoutId },
      include: { vendor: true },
    });

    if (!payout) {
      throw new Error('Payout not found');
    }

    // Update status to processing
    await prisma.payout.update({
      where: { id: payoutId },
      data: { status: 'processing' },
    });

    try {
      // In a real implementation, this would call the Razorpay API
      // to initiate the actual payout transfer
      
      // Simulate API call delay
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // For demo purposes, we'll randomly succeed or fail
      const success = Math.random() > 0.3;
      
      if (success) {
        const updatedPayout = await prisma.payout.update({
          where: { id: payoutId },
          data: {
            status: 'completed',
            processedAt: new Date(),
            payoutReferenceId: `rzp_payout_${Date.now()}`, // Mock Razorpay reference ID
          },
        });
        
        logger.info('Payout processed successfully', { payoutId, referenceId: updatedPayout.payoutReferenceId });
        return updatedPayout;
      } else {
        const updatedPayout = await prisma.payout.update({
          where: { id: payoutId },
          data: {
            status: 'failed',
            failureReason: 'Insufficient funds in account',
            failedAt: new Date(),
          },
        });
        
        logger.error('Payout processing failed', { payoutId, reason: updatedPayout.failureReason });
        return updatedPayout;
      }
    } catch (error: any) {
      const updatedPayout = await prisma.payout.update({
        where: { id: payoutId },
        data: {
          status: 'failed',
          failureReason: error.message || 'Unknown error occurred',
          failedAt: new Date(),
        },
      });
      
      logger.error('Payout processing error', { payoutId, error: error.message });
      return updatedPayout;
    }
  }

  /**
   * Handle payout webhook events from Razorpay
   */
  async handlePayoutWebhook(event: string, payload: any) {
    const payoutId = payload.payout_id;
    
    logger.info('Handling payout webhook', { event, payoutId });
    
    switch (event) {
      case 'payout.created':
        // Create payout record if it doesn't exist
        await prisma.payout.upsert({
          where: { payoutId },
          create: {
            payoutId,
            vendorId: payload.vendor_id || 'unknown',
            amountPaise: payload.amount,
            currency: payload.currency,
            status: payload.status,
            createdAt: payload.created_at ? new Date(payload.created_at * 1000) : new Date(),
            metadata: payload,
          },
          update: {
            status: payload.status,
            metadata: payload,
          },
        });
        break;

      case 'payout.processed':
        await prisma.payout.update({
          where: { payoutId },
          data: {
            status: 'completed',
            processedAt: payload.processed_at ? new Date(payload.processed_at * 1000) : new Date(),
            payoutReferenceId: payload.reference_id,
          },
        });
        break;

      case 'payout.failed':
        await prisma.payout.update({
          where: { payoutId },
          data: {
            status: 'failed',
            failureReason: payload.failure_reason,
            failedAt: payload.failed_at ? new Date(payload.failed_at * 1000) : new Date(),
          },
        });
        break;

      case 'payout.reversed':
        await prisma.payout.update({
          where: { payoutId },
          data: {
            status: 'reversed',
            reversedAt: payload.reversed_at ? new Date(payload.reversed_at * 1000) : new Date(),
            reversalReason: payload.reversal_reason,
          },
        });
        break;
    }
  }
}