import { z } from 'zod';

// Query parameters for listing payouts
export const GetPayoutsQuerySchema = z.object({
  page: z.number().min(1).default(1),
  limit: z.number().min(1).max(100).default(20),
  status: z.enum(['pending', 'processing', 'completed', 'failed', 'cancelled']).optional(),
  vendorId: z.string().optional(),
  fromDate: z.string().optional(),
  toDate: z.string().optional(),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});

// Request body for creating a payout
export const CreatePayoutSchema = z.object({
  vendorId: z.string(),
  amountPaise: z.number().positive(),
  currency: z.string().default('INR'),
  notes: z.string().optional(),
  purpose: z.string().optional(),
  fundAccountId: z.string(), // Razorpay fund account ID
});

// Request body for updating a payout
export const UpdatePayoutSchema = z.object({
  status: z.enum(['pending', 'processing', 'completed', 'failed', 'cancelled']).optional(),
  notes: z.string().optional(),
  metadata: z.record(z.any()).optional(),
});

// Request body for initiating bulk payouts
export const BulkPayoutSchema = z.object({
  payouts: z.array(CreatePayoutSchema),
});

// Request body for cancelling a payout
export const CancelPayoutSchema = z.object({
  reason: z.string().min(1),
});

// Types inferred from schemas
export type GetPayoutsQuery = z.infer<typeof GetPayoutsQuerySchema>;
export type CreatePayoutRequest = z.infer<typeof CreatePayoutSchema>;
export type UpdatePayoutRequest = z.infer<typeof UpdatePayoutSchema>;
export type BulkPayoutRequest = z.infer<typeof BulkPayoutSchema>;
export type CancelPayoutRequest = z.infer<typeof CancelPayoutSchema>;