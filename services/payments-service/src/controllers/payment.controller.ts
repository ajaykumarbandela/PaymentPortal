import { Request, Response } from 'express';
import { PaymentService } from '../services/payment.service';
import { asyncHandler, logger } from '@extrahand/shared';

const paymentService = new PaymentService();

export class PaymentController {
  /**
   * POST /orders
   */
  createOrder = asyncHandler(async (req: Request, res: Response) => {
    const result = await paymentService.createOrder(req.body);

    logger.info('Order created successfully', {
      correlationId: req.headers['x-correlation-id'],
      orderId: result.order.id,
    });

    res.status(201).json({
      success: true,
      data: result,
      meta: {
        correlationId: req.headers['x-correlation-id'],
        timestamp: new Date().toISOString(),
      },
    });
  });

  /**
   * POST /payments/capture
   */
  capturePayment = asyncHandler(async (req: Request, res: Response) => {
    const payment = await paymentService.capturePayment(req.body);

    logger.info('Payment captured successfully', {
      correlationId: req.headers['x-correlation-id'],
      paymentId: payment.id,
    });

    res.json({
      success: true,
      data: payment,
      meta: {
        correlationId: req.headers['x-correlation-id'],
        timestamp: new Date().toISOString(),
      },
    });
  });

  /**
   * GET /payments
   */
  listPayments = asyncHandler(async (req: Request, res: Response) => {
    const result = await paymentService.listPayments(req.query as any);

    res.json({
      success: true,
      data: result.data,
      pagination: result.pagination,
      meta: {
        correlationId: req.headers['x-correlation-id'],
        timestamp: new Date().toISOString(),
      },
    });
  });

  /**
   * GET /payments/:id
   */
  getPaymentById = asyncHandler(async (req: Request, res: Response) => {
    const payment = await paymentService.getPaymentById(req.params.id);

    res.json({
      success: true,
      data: payment,
      meta: {
        correlationId: req.headers['x-correlation-id'],
        timestamp: new Date().toISOString(),
      },
    });
  });

  /**
   * GET /payments/stats
   */
  getPaymentStats = asyncHandler(async (req: Request, res: Response) => {
    const { fromDate, toDate } = req.query;

    const stats = await paymentService.getPaymentStats(
      fromDate ? new Date(fromDate as string) : undefined,
      toDate ? new Date(toDate as string) : undefined
    );

    res.json({
      success: true,
      data: stats,
      meta: {
        correlationId: req.headers['x-correlation-id'],
        timestamp: new Date().toISOString(),
      },
    });
  });

  /**
   * POST /payments/webhook
   * Receive payment data from frontend application
   */
  receiveWebhook = asyncHandler(async (req: Request, res: Response) => {
    const apiKey = req.headers['x-api-key'];
    
    // Validate API key
    if (!apiKey || apiKey !== process.env.WEBHOOK_API_KEY) {
      logger.warn('Unauthorized webhook attempt', {
        ip: req.ip,
        headers: req.headers,
      });
      
      return res.status(401).json({
        success: false,
        error: 'Unauthorized',
      });
    }

    const paymentData = req.body;
    
    logger.info('Received payment webhook', {
      orderId: paymentData.orderId,
      paymentId: paymentData.paymentId,
      amount: paymentData.amountPaise,
    });

    try {
      // Store payment in database
      const result = await paymentService.storeWebhookPayment(paymentData);

      res.json({
        success: true,
        data: result,
        meta: {
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error: any) {
      logger.error('Failed to process payment webhook', {
        error: error.message,
        paymentId: paymentData.paymentId,
      });

      // Return success even on error to prevent retries
      res.json({
        success: false,
        error: error.message,
        note: 'Payment received but processing failed',
      });
    }
  });
}
