import { PrismaClient } from '@prisma/client';
import {
  NotFoundError,
  ConflictError,
  logger,
  MoneyUtils,
  RefundStatus,
} from '@extrahand/shared';
import { CreateRefundDto, ApproveRefundDto, RejectRefundDto } from '../dtos/refund.dto';
import { RazorpayGateway } from '../gateways/razorpay.gateway';

const prisma = new PrismaClient();

export class RefundService {
  private razorpayGateway: RazorpayGateway;

  constructor() {
    this.razorpayGateway = new RazorpayGateway();
  }

  /**
   * Create refund request
   */
  async createRefund(data: CreateRefundDto, initiatedBy: string) {
    const payment = await prisma.payment.findUnique({
      where: { id: data.paymentId },
      include: {
        fees: true,
        refunds: true,
      },
    });

    if (!payment) {
      throw new NotFoundError('Payment');
    }

    if (payment.status !== 'captured') {
      throw new ConflictError('Payment must be captured to refund');
    }

    // Calculate refundable amount
    const totalRefunded = payment.refunds
      .filter(r => r.status === 'processed')
      .reduce((sum, r) => sum + r.amountPaise, 0);

    const refundableAmount = payment.amountPaise - totalRefunded;

    const refundAmount = data.amountPaise || refundableAmount;

    if (refundAmount > refundableAmount) {
      throw new ConflictError(`Refundable amount is ₹${MoneyUtils.paiseToRupees(refundableAmount)}`);
    }

    MoneyUtils.validateAmount(refundAmount);

    // Create refund request (pending approval)
    const refund = await prisma.refund.create({
      data: {
        refundId: `rfnd_${Date.now()}`,
        paymentId: payment.id,
        amountPaise: refundAmount,
        currency: payment.currency,
        status: RefundStatus.PENDING,
        reason: data.reason,
        notes: data.notes || {},
        initiatedBy,
      },
    });

    logger.info('Refund request created', {
      refundId: refund.id,
      paymentId: payment.id,
      amountPaise: refundAmount,
    });

    return refund;
  }

  /**
   * Approve refund and process with Razorpay
   */
  async approveRefund(refundId: string, approvedBy: string, data?: ApproveRefundDto) {
    const refund = await prisma.refund.findUnique({
      where: { id: refundId },
      include: {
        payment: {
          include: {
            fees: true,
          },
        },
      },
    });

    if (!refund) {
      throw new NotFoundError('Refund');
    }

    if (refund.status !== RefundStatus.PENDING) {
      throw new ConflictError('Only pending refunds can be approved');
    }

    // Process refund with Razorpay
    const razorpayRefund = await this.razorpayGateway.createRefund(
      refund.payment.razorpayPaymentId!,
      refund.amountPaise,
      data?.approvalNotes
    );

    // Calculate prorated fee refund
    const originalFee = refund.payment.fees?.[0]?.totalFeePaise || 0;
    const proratedFee = MoneyUtils.prorateRefundFee(
      refund.payment.amountPaise,
      refund.amountPaise,
      originalFee
    );

    // Update refund
    const updatedRefund = await prisma.$transaction(async (tx) => {
      const updated = await tx.refund.update({
        where: { id: refundId },
        data: {
          razorpayRefundId: razorpayRefund.id,
          status: RefundStatus.PROCESSING,
          approvedBy,
          notes: {
            ...(refund.notes as any),
            approvalNotes: data?.approvalNotes,
            proratedFeePaise: proratedFee,
          },
        },
      });

      // Update payment status
      const totalRefunded = await tx.refund.aggregate({
        where: {
          paymentId: refund.paymentId,
          status: { in: [RefundStatus.PROCESSING, RefundStatus.PROCESSED] },
        },
        _sum: { amountPaise: true },
      });

      const totalRefundedAmount = totalRefunded._sum.amountPaise || 0;

      if (totalRefundedAmount >= refund.payment.amountPaise) {
        await tx.payment.update({
          where: { id: refund.paymentId },
          data: { status: 'refunded' },
        });
      } else {
        await tx.payment.update({
          where: { id: refund.paymentId },
          data: { status: 'partial_refund' },
        });
      }

      return updated;
    });

    logger.info('Refund approved and processed', {
      refundId: updatedRefund.id,
      razorpayRefundId: razorpayRefund.id,
      approvedBy,
    });

    return updatedRefund;
  }

  /**
   * Reject refund
   */
  async rejectRefund(refundId: string, rejectedBy: string, data: RejectRefundDto) {
    const refund = await prisma.refund.findUnique({
      where: { id: refundId },
    });

    if (!refund) {
      throw new NotFoundError('Refund');
    }

    if (refund.status !== RefundStatus.PENDING) {
      throw new ConflictError('Only pending refunds can be rejected');
    }

    const updatedRefund = await prisma.refund.update({
      where: { id: refundId },
      data: {
        status: RefundStatus.CANCELLED,
        rejectedBy,
        rejectionReason: data.rejectionReason,
      },
    });

    logger.info('Refund rejected', {
      refundId: updatedRefund.id,
      rejectedBy,
      reason: data.rejectionReason,
    });

    return updatedRefund;
  }

  /**
   * Get refund by ID
   */
  async getRefundById(refundId: string) {
    const refund = await prisma.refund.findUnique({
      where: { id: refundId },
      include: {
        payment: true,
        initiator: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        approver: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        rejecter: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    if (!refund) {
      throw new NotFoundError('Refund');
    }

    return refund;
  }

  /**
   * List refunds
   */
  async listRefunds(filters?: {
    status?: RefundStatus;
    paymentId?: string;
    page?: number;
    limit?: number;
  }) {
    const { status, paymentId, page = 1, limit = 20 } = filters || {};

    const where: any = {};
    if (status) where.status = status;
    if (paymentId) where.paymentId = paymentId;

    const [refunds, total] = await Promise.all([
      prisma.refund.findMany({
        where,
        include: {
          payment: true,
          initiator: {
            select: { id: true, name: true, email: true },
          },
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.refund.count({ where }),
    ]);

    return {
      data: refunds,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}
