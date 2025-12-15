import Razorpay from 'razorpay';
import crypto from 'crypto';
import winston from 'winston';

export interface RetryConfig {
  maxRetries: number;
  baseDelayMs: number;
  maxDelayMs: number;
  exponentialBase: number;
}

export interface RazorpayConfig {
  keyId: string;
  keySecret: string;
  webhookSecret?: string;
  retry?: RetryConfig;
  timeout?: number;
}

export interface IdempotencyOptions {
  key: string;
  ttlSeconds?: number;
}

export interface CreateOrderParams {
  amount: number; // in paise
  currency: string;
  receipt?: string;
  notes?: Record<string, any>;
  partialPayment?: boolean;
}

export interface CapturePaymentParams {
  paymentId: string;
  amount: number; // in paise
  currency: string;
}

export interface CreateRefundParams {
  paymentId: string;
  amount?: number; // in paise, optional for full refund
  notes?: Record<string, any>;
  speed?: 'normal' | 'optimum';
}

export interface FetchPaymentParams {
  paymentId: string;
  expand?: string[];
}

export interface FetchSettlementParams {
  settlementId?: string;
  from?: number; // Unix timestamp
  to?: number; // Unix timestamp
  count?: number;
  skip?: number;
}

export interface FetchPayoutParams {
  payoutId?: string;
  accountNumber?: string;
  from?: number;
  to?: number;
  count?: number;
  skip?: number;
}

export class RazorpayGatewayError extends Error {
  constructor(
    message: string,
    public statusCode?: number,
    public razorpayError?: any,
    public isRetryable: boolean = false
  ) {
    super(message);
    this.name = 'RazorpayGatewayError';
  }
}

export class RazorpayGatewayAdapter {
  private razorpay: Razorpay;
  private config: Required<RazorpayConfig>;
  private logger: winston.Logger;
  private idempotencyCache: Map<string, any> = new Map();

  constructor(config: RazorpayConfig) {
    this.config = {
      keyId: config.keyId,
      keySecret: config.keySecret,
      webhookSecret: config.webhookSecret || '',
      timeout: config.timeout || 30000,
      retry: config.retry || {
        maxRetries: 3,
        baseDelayMs: 1000,
        maxDelayMs: 10000,
        exponentialBase: 2,
      },
    };

    this.razorpay = new Razorpay({
      key_id: this.config.keyId,
      key_secret: this.config.keySecret,
    });

    this.logger = winston.createLogger({
      level: 'info',
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json()
      ),
      defaultMeta: { service: 'razorpay-gateway-adapter' },
      transports: [new winston.transports.Console()],
    });
  }

  /**
   * Create Razorpay order with retry and idempotency
   */
  async createOrder(
    params: CreateOrderParams,
    idempotency?: IdempotencyOptions
  ): Promise<any> {
    const operationId = idempotency?.key || `order_${Date.now()}`;

    // Check idempotency cache
    if (idempotency && this.idempotencyCache.has(idempotency.key)) {
      this.logger.info('Idempotency hit for createOrder', { key: idempotency.key });
      return this.idempotencyCache.get(idempotency.key);
    }

    const operation = async () => {
      try {
        const order = await this.razorpay.orders.create({
          amount: params.amount,
          currency: params.currency,
          receipt: params.receipt,
          notes: params.notes,
          partial_payment: params.partialPayment,
        });

        this.logger.info('Order created successfully', {
          orderId: order.id,
          amount: params.amount,
          operationId,
        });

        // Cache for idempotency
        if (idempotency) {
          this.idempotencyCache.set(idempotency.key, order);
          setTimeout(() => {
            this.idempotencyCache.delete(idempotency.key);
          }, (idempotency.ttlSeconds || 86400) * 1000);
        }

        return order;
      } catch (error: any) {
        this.logger.error('Failed to create order', {
          error: error.message,
          statusCode: error.statusCode,
          operationId,
        });
        throw new RazorpayGatewayError(
          `Order creation failed: ${error.message}`,
          error.statusCode,
          error,
          this.isRetryableError(error)
        );
      }
    };

    return this.executeWithRetry(operation, 'createOrder');
  }

  /**
   * Fetch payment details with retry
   */
  async fetchPayment(params: FetchPaymentParams): Promise<any> {
    const operation = async () => {
      try {
        const payment = await this.razorpay.payments.fetch(params.paymentId, {
          expand: params.expand,
        } as any);

        this.logger.info('Payment fetched successfully', {
          paymentId: params.paymentId,
        });

        return payment;
      } catch (error: any) {
        this.logger.error('Failed to fetch payment', {
          error: error.message,
          paymentId: params.paymentId,
        });
        throw new RazorpayGatewayError(
          `Payment fetch failed: ${error.message}`,
          error.statusCode,
          error,
          this.isRetryableError(error)
        );
      }
    };

    return this.executeWithRetry(operation, 'fetchPayment');
  }

  /**
   * Capture payment with retry and idempotency
   */
  async capturePayment(
    params: CapturePaymentParams,
    idempotency?: IdempotencyOptions
  ): Promise<any> {
    const operationId = idempotency?.key || `capture_${params.paymentId}`;

    if (idempotency && this.idempotencyCache.has(idempotency.key)) {
      this.logger.info('Idempotency hit for capturePayment', { key: idempotency.key });
      return this.idempotencyCache.get(idempotency.key);
    }

    const operation = async () => {
      try {
        const payment = await this.razorpay.payments.capture(
          params.paymentId,
          params.amount,
          params.currency
        );

        this.logger.info('Payment captured successfully', {
          paymentId: params.paymentId,
          amount: params.amount,
          operationId,
        });

        if (idempotency) {
          this.idempotencyCache.set(idempotency.key, payment);
          setTimeout(() => {
            this.idempotencyCache.delete(idempotency.key);
          }, (idempotency.ttlSeconds || 86400) * 1000);
        }

        return payment;
      } catch (error: any) {
        this.logger.error('Failed to capture payment', {
          error: error.message,
          paymentId: params.paymentId,
          operationId,
        });
        throw new RazorpayGatewayError(
          `Payment capture failed: ${error.message}`,
          error.statusCode,
          error,
          this.isRetryableError(error)
        );
      }
    };

    return this.executeWithRetry(operation, 'capturePayment');
  }

  /**
   * Create refund with retry and idempotency
   */
  async createRefund(
    params: CreateRefundParams,
    idempotency?: IdempotencyOptions
  ): Promise<any> {
    const operationId = idempotency?.key || `refund_${params.paymentId}_${Date.now()}`;

    if (idempotency && this.idempotencyCache.has(idempotency.key)) {
      this.logger.info('Idempotency hit for createRefund', { key: idempotency.key });
      return this.idempotencyCache.get(idempotency.key);
    }

    const operation = async () => {
      try {
        const refund = await this.razorpay.payments.refund(params.paymentId, {
          amount: params.amount,
          notes: params.notes,
          speed: params.speed,
        });

        this.logger.info('Refund created successfully', {
          refundId: refund.id,
          paymentId: params.paymentId,
          amount: params.amount,
          operationId,
        });

        if (idempotency) {
          this.idempotencyCache.set(idempotency.key, refund);
          setTimeout(() => {
            this.idempotencyCache.delete(idempotency.key);
          }, (idempotency.ttlSeconds || 86400) * 1000);
        }

        return refund;
      } catch (error: any) {
        this.logger.error('Failed to create refund', {
          error: error.message,
          paymentId: params.paymentId,
          operationId,
        });
        throw new RazorpayGatewayError(
          `Refund creation failed: ${error.message}`,
          error.statusCode,
          error,
          this.isRetryableError(error)
        );
      }
    };

    return this.executeWithRetry(operation, 'createRefund');
  }

  /**
   * Fetch refund details
   */
  async fetchRefund(refundId: string): Promise<any> {
    const operation = async () => {
      try {
        const refund = await this.razorpay.refunds.fetch(refundId);

        this.logger.info('Refund fetched successfully', { refundId });

        return refund;
      } catch (error: any) {
        this.logger.error('Failed to fetch refund', {
          error: error.message,
          refundId,
        });
        throw new RazorpayGatewayError(
          `Refund fetch failed: ${error.message}`,
          error.statusCode,
          error,
          this.isRetryableError(error)
        );
      }
    };

    return this.executeWithRetry(operation, 'fetchRefund');
  }

  /**
   * Fetch settlements with pagination
   */
  async fetchSettlements(params: FetchSettlementParams = {}): Promise<any> {
    const operation = async () => {
      try {
        if (params.settlementId) {
          const settlement = await this.razorpay.settlements.fetch(params.settlementId);
          this.logger.info('Settlement fetched successfully', {
            settlementId: params.settlementId,
          });
          return settlement;
        }

        const settlements = await this.razorpay.settlements.all({
          from: params.from,
          to: params.to,
          count: params.count || 100,
          skip: params.skip || 0,
        });

        this.logger.info('Settlements fetched successfully', {
          count: settlements.items?.length || 0,
        });

        return settlements;
      } catch (error: any) {
        this.logger.error('Failed to fetch settlements', {
          error: error.message,
        });
        throw new RazorpayGatewayError(
          `Settlement fetch failed: ${error.message}`,
          error.statusCode,
          error,
          this.isRetryableError(error)
        );
      }
    };

    return this.executeWithRetry(operation, 'fetchSettlements');
  }

  /**
   * Fetch payouts with pagination
   */
  async fetchPayouts(params: FetchPayoutParams = {}): Promise<any> {
    const operation = async () => {
      try {
        // Note: Payouts API requires X account to be enabled
        const payouts = await (this.razorpay as any).payouts.all({
          account_number: params.accountNumber,
          from: params.from,
          to: params.to,
          count: params.count || 100,
          skip: params.skip || 0,
        });

        this.logger.info('Payouts fetched successfully', {
          count: payouts.items?.length || 0,
        });

        return payouts;
      } catch (error: any) {
        this.logger.error('Failed to fetch payouts', {
          error: error.message,
        });
        throw new RazorpayGatewayError(
          `Payout fetch failed: ${error.message}`,
          error.statusCode,
          error,
          this.isRetryableError(error)
        );
      }
    };

    return this.executeWithRetry(operation, 'fetchPayouts');
  }

  /**
   * Verify webhook signature
   */
  verifyWebhookSignature(body: string, signature: string, secret?: string): boolean {
    try {
      const webhookSecret = secret || this.config.webhookSecret;
      
      if (!webhookSecret) {
        throw new Error('Webhook secret not configured');
      }

      const expectedSignature = crypto
        .createHmac('sha256', webhookSecret)
        .update(body)
        .digest('hex');

      const isValid = crypto.timingSafeEqual(
        Buffer.from(signature),
        Buffer.from(expectedSignature)
      );

      this.logger.info('Webhook signature verification', { isValid });

      return isValid;
    } catch (error: any) {
      this.logger.error('Webhook signature verification failed', {
        error: error.message,
      });
      return false;
    }
  }

  /**
   * Verify payment signature (for frontend verification)
   */
  verifyPaymentSignature(
    orderId: string,
    paymentId: string,
    signature: string
  ): boolean {
    try {
      const expectedSignature = crypto
        .createHmac('sha256', this.config.keySecret)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');

      const isValid = crypto.timingSafeEqual(
        Buffer.from(signature),
        Buffer.from(expectedSignature)
      );

      this.logger.info('Payment signature verification', { isValid });

      return isValid;
    } catch (error: any) {
      this.logger.error('Payment signature verification failed', {
        error: error.message,
      });
      return false;
    }
  }

  /**
   * Execute operation with exponential backoff retry
   */
  private async executeWithRetry<T>(
    operation: () => Promise<T>,
    operationName: string
  ): Promise<T> {
    let lastError: Error | undefined;

    for (let attempt = 0; attempt <= this.config.retry.maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error: any) {
        lastError = error;

        if (error instanceof RazorpayGatewayError && !error.isRetryable) {
          this.logger.error('Non-retryable error, giving up', {
            operationName,
            attempt,
            error: error.message,
          });
          throw error;
        }

        if (attempt < this.config.retry.maxRetries) {
          const delay = this.calculateBackoffDelay(attempt);
          this.logger.warn('Operation failed, retrying', {
            operationName,
            attempt: attempt + 1,
            maxRetries: this.config.retry.maxRetries,
            delayMs: delay,
          });
          await this.sleep(delay);
        }
      }
    }

    this.logger.error('Operation failed after all retries', {
      operationName,
      attempts: this.config.retry.maxRetries + 1,
    });

    throw lastError || new Error('Operation failed');
  }

  /**
   * Calculate exponential backoff delay with jitter
   */
  private calculateBackoffDelay(attempt: number): number {
    const exponentialDelay =
      this.config.retry.baseDelayMs *
      Math.pow(this.config.retry.exponentialBase, attempt);

    const delayWithJitter = exponentialDelay * (0.5 + Math.random() * 0.5);

    return Math.min(delayWithJitter, this.config.retry.maxDelayMs);
  }

  /**
   * Check if error is retryable
   */
  private isRetryableError(error: any): boolean {
    // Retry on network errors, timeouts, and 5xx errors
    const retryableStatusCodes = [408, 429, 500, 502, 503, 504];
    
    if (error.statusCode && retryableStatusCodes.includes(error.statusCode)) {
      return true;
    }

    if (error.code === 'ECONNRESET' || error.code === 'ETIMEDOUT') {
      return true;
    }

    return false;
  }

  /**
   * Sleep utility
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Get metrics
   */
  getMetrics() {
    return {
      idempotencyCacheSize: this.idempotencyCache.size,
    };
  }

  /**
   * Clear idempotency cache (for testing)
   */
  clearIdempotencyCache() {
    this.idempotencyCache.clear();
  }
}

export default RazorpayGatewayAdapter;
