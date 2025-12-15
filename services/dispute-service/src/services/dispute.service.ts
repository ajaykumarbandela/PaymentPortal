import { PrismaClient } from '@prisma/client';
import { logger } from '@extrahand/shared';
import { 
  GetDisputesQuery,
  CreateDisputeRequest,
  UpdateDisputeRequest,
  SubmitDisputeResponseRequest
} from '../dtos/dispute.dto';

const prisma = new PrismaClient();

export class DisputeService {
  /**
   * List disputes with filters and pagination
   */
  async listDisputes(query: GetDisputesQuery) {
    const { page, limit, status, paymentId, fromDate, toDate, sortBy, sortOrder } = query;

    const where: any = {};
    
    if (status) where.status = status;
    if (paymentId) where.paymentId = paymentId;
    
    if (fromDate || toDate) {
      where.createdAt = {};
      if (fromDate) where.createdAt.gte = new Date(fromDate);
      if (toDate) where.createdAt.lte = new Date(toDate);
    }

    const [disputes, total] = await Promise.all([
      prisma.dispute.findMany({
        where,
        include: {
          payment: true,
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { 
          [sortBy || 'createdAt']: sortOrder || 'desc' 
        },
      }),
      prisma.dispute.count({ where }),
    ]);

    return {
      data: disputes,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get dispute by ID
   */
  async getDisputeById(disputeId: string) {
    const dispute = await prisma.dispute.findUnique({
      where: { id: disputeId },
      include: {
        payment: true,
      },
    });

    if (!dispute) {
      throw new Error('Dispute not found');
    }

    return dispute;
  }

  /**
   * Create a new dispute
   */
  async createDispute(data: CreateDisputeRequest) {
    // Verify payment exists
    const payment = await prisma.payment.findUnique({
      where: { id: data.paymentId },
    });

    if (!payment) {
      throw new Error('Payment not found');
    }

    // Create dispute record
    const dispute = await prisma.dispute.create({
      data: {
        disputeId: `disp_${Date.now()}`,
        paymentId: data.paymentId,
        amountPaise: data.amountPaise,
        reason: data.reason,
        reasonCode: data.reasonCode,
        evidenceUrls: data.evidenceUrls || [],
        status: 'open',
        respondBy: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
      },
    });

    logger.info('Dispute created', { disputeId: dispute.id, paymentId: data.paymentId });
    return dispute;
  }

  /**
   * Update dispute
   */
  async updateDispute(disputeId: string, data: UpdateDisputeRequest) {
    const updateData: any = {};
    
    if (data.status) updateData.status = data.status;
    if (data.comments) updateData.comments = data.comments;
    
    if (data.evidenceUrls) {
      // Merge with existing evidence URLs
      const existingDispute = await prisma.dispute.findUnique({
        where: { id: disputeId },
      });
      
      if (existingDispute) {
        updateData.evidenceUrls = [...existingDispute.evidenceUrls, ...data.evidenceUrls];
      }
    }

    const dispute = await prisma.dispute.update({
      where: { id: disputeId },
      data: updateData,
    });

    logger.info('Dispute updated', { disputeId, status: data.status });
    return dispute;
  }

  /**
   * Add evidence to dispute
   */
  async addEvidence(disputeId: string, evidenceUrls: string[]) {
    const dispute = await prisma.dispute.findUnique({
      where: { id: disputeId },
    });

    if (!dispute) {
      throw new Error('Dispute not found');
    }

    const updatedDispute = await prisma.dispute.update({
      where: { id: disputeId },
      data: {
        evidenceUrls: [...dispute.evidenceUrls, ...evidenceUrls],
        respondedAt: new Date(),
      },
    });

    logger.info('Evidence added to dispute', { disputeId, evidenceCount: evidenceUrls.length });
    return updatedDispute;
  }

  /**
   * Submit dispute response to Razorpay
   */
  async submitDisputeResponse(data: SubmitDisputeResponseRequest) {
    const dispute = await prisma.dispute.findUnique({
      where: { id: data.disputeId },
    });

    if (!dispute) {
      throw new Error('Dispute not found');
    }

    // In a real implementation, this would call the Razorpay API
    // to submit the dispute response with evidence
    
    logger.info('Dispute response submitted', { disputeId: data.disputeId });
    
    // Update dispute status to under_review
    const updatedDispute = await prisma.dispute.update({
      where: { id: data.disputeId },
      data: {
        status: 'under_review',
        respondedAt: new Date(),
      },
    });

    return {
      success: true,
      dispute: updatedDispute,
    };
  }

  /**
   * Handle dispute webhook events from Razorpay
   */
  async handleDisputeWebhook(event: string, payload: any) {
    const disputeId = payload.dispute_id;
    
    logger.info('Handling dispute webhook', { event, disputeId });
    
    switch (event) {
      case 'dispute.created':
        // Create dispute record if it doesn't exist
        await prisma.dispute.upsert({
          where: { disputeId },
          create: {
            disputeId,
            paymentId: payload.payment_id,
            amountPaise: payload.amount,
            amountDeductedPaise: payload.amount_deducted || 0,
            reason: payload.reason,
            reasonCode: payload.reason_code,
            status: 'open',
            respondBy: payload.respond_by ? new Date(payload.respond_by * 1000) : null,
            metadata: payload,
          },
          update: {
            status: 'open',
            metadata: payload,
          },
        });
        break;

      case 'dispute.won':
        await prisma.dispute.update({
          where: { disputeId },
          data: {
            status: 'won',
            wonAt: new Date(),
          },
        });
        break;

      case 'dispute.lost':
        await prisma.dispute.update({
          where: { disputeId },
          data: {
            status: 'lost',
            lostAt: new Date(),
          },
        });
        break;

      case 'dispute.closed':
        await prisma.dispute.update({
          where: { disputeId },
          data: {
            status: 'closed',
            closedAt: new Date(),
          },
        });
        break;
    }
  }
}