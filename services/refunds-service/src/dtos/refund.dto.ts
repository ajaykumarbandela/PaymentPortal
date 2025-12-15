import { z } from 'zod';

export const createRefundSchema = z.object({
  paymentId: z.string().min(1, 'Payment ID is required'),
  amountPaise: z.number().int().positive('Amount must be positive').optional(),
  reason: z.string().min(1, 'Reason is required'),
  notes: z.record(z.string()).optional(),
});

export const approveRefundSchema = z.object({
  approvalNotes: z.string().optional(),
});

export const rejectRefundSchema = z.object({
  rejectionReason: z.string().min(1, 'Rejection reason is required'),
});

export type CreateRefundDto = z.infer<typeof createRefundSchema>;
export type ApproveRefundDto = z.infer<typeof approveRefundSchema>;
export type RejectRefundDto = z.infer<typeof rejectRefundSchema>;
