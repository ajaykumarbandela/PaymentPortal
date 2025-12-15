import { PrismaClient, PaymentStatus, PaymentMethod, Prisma } from '@prisma/client';
import {
  NotFoundError,
  ConflictError,
  logger,
  MoneyUtils,
} from '@extrahand/shared';
import { CreateOrderDto, CapturePaymentDto, GetPaymentsQuery } from '../dtos/payment.dto';
import { RazorpayGateway } from '../gateways/razorpay.gateway';
import { Queue } from 'bullmq';
import Redis from 'ioredis';

const prisma = new PrismaClient();

export class PaymentService {
  private razorpayGateway: RazorpayGateway;
  private paymentQueue: Queue;

  constructor() {
    this.razorpayGateway = new RazorpayGateway();
    
    const redis = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
      password: process.env.REDIS_PASSWORD,
      maxRetriesPerRequest: null,
    });

    this.paymentQueue = new Queue('payments', { connection: redis });
  }

  /**
   * Create order and Razorpay order
   */
  async createOrder(data: CreateOrderDto) {
    // Validate amount matches items total
    const calculatedTotal = data.items.reduce(
      (sum, item) => sum + item.pricePaise * item.quantity,
      0
    );

    if (calculatedTotal !== data.amountPaise) {
      throw new ConflictError('Amount mismatch with items total');
    }

    MoneyUtils.validateAmount(data.amountPaise);

    // Create Razorpay order
    const razorpayOrder = await this.razorpayGateway.createOrder(
      data.amountPaise,
      data.currency,
      data.notes
    );

    // Create order in database
    const order = await prisma.$transaction(async (tx) => {
      const newOrder = await tx.order.create({
        data: {
          orderId: razorpayOrder.id,
          customerId: data.customerId,
          amountPaise: data.amountPaise,
          currency: data.currency,
          status: 'pending',
          metadata: data.metadata || {},
          items: {
            create: data.items.map((item) => ({
              name: item.name,
              description: item.description,
              quantity: item.quantity,
              pricePaise: item.pricePaise,
              totalPaise: item.pricePaise * item.quantity,
            })),
          },
        },
        include: {
          items: true,
        },
      });

      // Create payment record
      await tx.payment.create({
        data: {
          paymentId: `pay_${razorpayOrder.id}`,
          razorpayOrderId: razorpayOrder.id,
          orderId: newOrder.id,
          customerId: data.customerId,
          amountPaise: data.amountPaise,
          currency: data.currency,
          status: PaymentStatus.PENDING,
          notes: data.notes || {},
        },
      });

      return newOrder;
    });

    logger.info('Order created', {
      orderId: order.id,
      razorpayOrderId: razorpayOrder.id,
      amountPaise: data.amountPaise,
    });

    return {
      order,
      razorpayOrderId: razorpayOrder.id,
      razorpayKeyId: process.env.RAZORPAY_KEY_ID,
    };
  }

  /**
   * Capture payment after successful payment
   */
  async capturePayment(data: CapturePaymentDto) {
    // Verify signature
    const isValid = this.razorpayGateway.verifyPaymentSignature(
      data.razorpayOrderId,
      data.razorpayPaymentId,
      data.razorpaySignature
    );

    if (!isValid) {
      throw new ConflictError('Invalid payment signature');
    }

    // Fetch payment from Razorpay
    const razorpayPayment = await this.razorpayGateway.fetchPayment(
      data.razorpayPaymentId
    );

    // Update payment in database
    const payment = await prisma.$transaction(async (tx) => {
      const updatedPayment = await tx.payment.update({
        where: { razorpayOrderId: data.razorpayOrderId },
        data: {
          razorpayPaymentId: data.razorpayPaymentId,
          razorpaySignature: data.razorpaySignature,
          status: PaymentStatus.CAPTURED,
          method: razorpayPayment.method as any,
          capturedAt: new Date(),
        },
      });

      // Calculate and store fees
      const feeCalc = MoneyUtils.calculateRazorpayFee(updatedPayment.amountPaise);

      await tx.paymentFee.create({
        data: {
          paymentId: updatedPayment.id,
          razorpayFeePaise: feeCalc.razorpayFeePaise,
          gstPaise: feeCalc.gstPaise,
          totalFeePaise: feeCalc.totalFeePaise,
        },
      });

      // Calculate GST breakdown
      const gstBreakdown = MoneyUtils.calculateGstBreakdown(
        feeCalc.razorpayFeePaise,
        0.18,
        false // Assuming intra-state
      );

      await tx.gstTax.create({
        data: {
          paymentId: updatedPayment.id,
          cgstPaise: gstBreakdown.cgstPaise,
          sgstPaise: gstBreakdown.sgstPaise,
          igstPaise: gstBreakdown.igstPaise,
          totalGstPaise: gstBreakdown.totalGstPaise,
          gstRate: 0.18,
        },
      });

      // Update order status
      await tx.order.update({
        where: { id: updatedPayment.orderId },
        data: { status: 'captured' },
      });

      return updatedPayment;
    });

    // Enqueue background job for reconciliation
    await this.paymentQueue.add('reconcile-payment', {
      paymentId: payment.id,
      razorpayPaymentId: data.razorpayPaymentId,
    });

    logger.info('Payment captured', {
      paymentId: payment.id,
      razorpayPaymentId: data.razorpayPaymentId,
      amountPaise: payment.amountPaise,
    });

    return payment;
  }

  /**
   * Get payment by ID
   */
  async getPaymentById(paymentId: string) {
    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
      include: {
        order: {
          include: {
            items: true,
          },
        },
        fees: true,
        gstTax: true,
        refunds: true,
      },
    });

    if (!payment) {
      throw new NotFoundError('Payment');
    }

    return payment;
  }

  /**
   * List payments with filters and pagination
   */
  async listPayments(query: GetPaymentsQuery) {
    const { page, limit, status, method, customerId, fromDate, toDate, sortBy, sortOrder } = query;

    const where: any = {};

    if (status) where.status = status;
    if (method) where.method = method;
    if (customerId) where.customerId = customerId;

    if (fromDate || toDate) {
      where.createdAt = {};
      if (fromDate) where.createdAt.gte = new Date(fromDate);
      if (toDate) where.createdAt.lte = new Date(toDate);
    }

    const [payments, total] = await Promise.all([
      prisma.payment.findMany({
        where,
        include: {
          order: true,
          fees: true,
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
      }),
      prisma.payment.count({ where }),
    ]);

    return {
      data: payments,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get payment statistics
   */
  async getPaymentStats(fromDate?: Date, toDate?: Date) {
    const where: any = {};

    if (fromDate || toDate) {
      where.createdAt = {};
      if (fromDate) where.createdAt.gte = fromDate;
      if (toDate) where.createdAt.lte = toDate;
    }

    const [totalPayments, capturedPayments, totalAmountResult, feeResult] = await Promise.all([
      prisma.payment.count({ where }),
      prisma.payment.count({ where: { ...where, status: PaymentStatus.CAPTURED } }),
      prisma.payment.aggregate({
        where: { ...where, status: PaymentStatus.CAPTURED },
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

    return {
      totalPayments,
      capturedPayments,
      totalAmountPaise: totalAmountResult._sum.amountPaise || 0,
      totalFeePaise: feeResult._sum.totalFeePaise || 0,
      totalGstPaise: feeResult._sum.gstPaise || 0,
    };
  }

  /**
   * Store payment received from webhook
   */
  async storeWebhookPayment(data: any) {
    const {
      orderId,
      paymentId,
      amountPaise,
      currency,
      status,
      method,
      email,
      phone,
      description,
      metadata,
      captured,
      capturedAt,
    } = data;

    logger.info('Storing webhook payment', {
      orderId,
      paymentId,
      amountPaise,
    });

    try {
      // Check if payment already exists by razorpayPaymentId
      const existingPayment = await prisma.payment.findUnique({
        where: { razorpayPaymentId: paymentId },
      });

      if (existingPayment) {
        logger.info('Payment already exists, updating', { paymentId });
        
        // Update existing payment
        return await prisma.payment.update({
          where: { id: existingPayment.id },
          data: {
            status: captured ? PaymentStatus.CAPTURED : PaymentStatus.AUTHORIZED,
            method: method ? (method.toUpperCase() as any) : PaymentMethod.CARD,
            capturedAt: capturedAt ? new Date(capturedAt) : null,
            metadata: metadata || {},
          },
        });
      }

      // Find or create customer
      let customer = await prisma.customer.findUnique({
        where: { email: email || 'unknown@example.com' },
      });

      if (!customer) {
        customer = await prisma.customer.create({
          data: {
            email: email || 'unknown@example.com',
            phone: phone || null,
            metadata: {},
          },
        });
      }

      // Create new order if it doesn't exist
      let order = await prisma.order.findUnique({
        where: { orderId },
      });

      if (!order) {
        logger.info('Order not found, creating new order', { orderId });
        
        order = await prisma.order.create({
          data: {
            orderId,
            customerId: customer.id,
            amountPaise,
            currency: currency || 'INR',
            status: captured ? 'PAID' : 'PENDING_PAYMENT',
            metadata: metadata || {},
          },
        });
      }

      // Create payment record
      const payment = await prisma.payment.create({
        data: {
          paymentId: `pay_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          razorpayOrderId: orderId,
          razorpayPaymentId: paymentId,
          orderId: order.id,
          customerId: customer.id,
          amountPaise,
          currency: currency || 'INR',
          status: captured ? PaymentStatus.CAPTURED : PaymentStatus.AUTHORIZED,
          method: method ? (method.toUpperCase() as any) : PaymentMethod.CARD,
          capturedAt: capturedAt ? new Date(capturedAt) : null,
          notes: description ? { description } : null,
          metadata: metadata || {},
        },
      });

      // Update order status if payment captured
      if (captured) {
        await prisma.order.update({
          where: { id: order.id },
          data: { status: 'PAID' },
        });
      }

      logger.info('Webhook payment stored successfully', {
        paymentId: payment.razorpayPaymentId,
        orderId: payment.razorpayOrderId,
      });

      return payment;
    } catch (error: any) {
      logger.error('Failed to store webhook payment', {
        error: error.message,
        stack: error.stack,
        paymentId,
      });
      throw error;
    }
  }
}
