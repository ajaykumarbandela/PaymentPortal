import { z } from 'zod';

export const GetSettlementsQuerySchema = z.object({
  page: z.number().min(1).default(1),
  limit: z.number().min(1).max(100).default(20),
  status: z.enum(['pending', 'processing', 'completed', 'failed']).optional(),
  fromDate: z.string().optional(),
  toDate: z.string().optional(),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});

export const ReconcileSettlementsSchema = z.object({
  date: z.string().datetime(),
});

export const ExportSettlementsSchema = z.object({
  fromDate: z.string().datetime().optional(),
  toDate: z.string().datetime().optional(),
  format: z.enum(['csv', 'json']).default('csv'),
});

export type GetSettlementsQuery = z.infer<typeof GetSettlementsQuerySchema>;
export type ReconcileSettlementsRequest = z.infer<typeof ReconcileSettlementsSchema>;
export type ExportSettlementsRequest = z.infer<typeof ExportSettlementsSchema>;