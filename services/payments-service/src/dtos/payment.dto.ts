import { z } from 'zod';
import { PaymentMethod } from '@extrahand/shared';

export const createOrderSchema = z.object({
  customerId: z.string().min(1, 'Customer ID is required'),
  amountPaise: z.number().int().positive('Amount must be positive'),
  currency: z.string().default('INR'),
  items: z.array(z.object({
    name: z.string(),
    description: z.string().optional(),
    quantity: z.number().int().positive(),
    pricePaise: z.number().int().positive(),
  })),
  notes: z.record(z.string()).optional(),
  metadata: z.record(z.any()).optional(),
});

export const capturePaymentSchema = z.object({
  razorpayOrderId: z.string().min(1, 'Razorpay order ID is required'),
  razorpayPaymentId: z.string().min(1, 'Razorpay payment ID is required'),
  razorpaySignature: z.string().min(1, 'Razorpay signature is required'),
});

export const getPaymentsQuerySchema = z.object({
  page: z.string().transform(Number).default('1'),
  limit: z.string().transform(Number).default('20'),
  status: z.string().optional(),
  method: z.nativeEnum(PaymentMethod).optional(),
  customerId: z.string().optional(),
  fromDate: z.string().optional(),
  toDate: z.string().optional(),
  sortBy: z.string().default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type CreateOrderDto = z.infer<typeof createOrderSchema>;
export type CapturePaymentDto = z.infer<typeof capturePaymentSchema>;
export type GetPaymentsQuery = z.infer<typeof getPaymentsQuerySchema>;
