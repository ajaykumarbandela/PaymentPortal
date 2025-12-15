import { z } from 'zod';

export const GetDisputesQuerySchema = z.object({
  page: z.number().min(1).default(1),
  limit: z.number().min(1).max(100).default(20),
  status: z.enum(['open', 'under_review', 'won', 'lost', 'closed']).optional(),
  paymentId: z.string().optional(),
  fromDate: z.string().optional(),
  toDate: z.string().optional(),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});

export const CreateDisputeSchema = z.object({
  paymentId: z.string(),
  amountPaise: z.number().positive(),
  reason: z.string().min(1),
  reasonCode: z.string().optional(),
  evidenceUrls: z.array(z.string().url()).optional(),
});

export const UpdateDisputeSchema = z.object({
  status: z.enum(['open', 'under_review', 'won', 'lost', 'closed']).optional(),
  evidenceUrls: z.array(z.string().url()).optional(),
  comments: z.string().optional(),
});

export const SubmitDisputeResponseSchema = z.object({
  disputeId: z.string(),
  evidence: z.object({
    customerEmail: z.string().email().optional(),
    customerContact: z.string().optional(),
    productDescription: z.string().optional(),
    refundPolicy: z.string().optional(),
    shippingProof: z.string().optional(),
    billingProof: z.string().optional(),
    cancellationPolicy: z.string().optional(),
    termsAndConditions: z.string().optional(),
    notes: z.string().optional(),
  }),
});

export type GetDisputesQuery = z.infer<typeof GetDisputesQuerySchema>;
export type CreateDisputeRequest = z.infer<typeof CreateDisputeSchema>;
export type UpdateDisputeRequest = z.infer<typeof UpdateDisputeSchema>;
export type SubmitDisputeResponseRequest = z.infer<typeof SubmitDisputeResponseSchema>;