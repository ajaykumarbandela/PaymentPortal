import { z } from 'zod';

export const GetDashboardStatsSchema = z.object({
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
});

export const GetChartDataSchema = z.object({
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
  groupBy: z.enum(['hour', 'day', 'week', 'month']).default('day'),
});

export const GetKpiSchema = z.object({
  kpi: z.enum(['revenue', 'transactions', 'success_rate', 'refund_rate']),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
});

export const GenerateReportSchema = z.object({
  type: z.enum(['daily', 'weekly', 'monthly', 'custom']),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
  format: z.enum(['csv', 'json', 'pdf']).default('csv'),
});

export type GetDashboardStatsRequest = z.infer<typeof GetDashboardStatsSchema>;
export type GetChartDataRequest = z.infer<typeof GetChartDataSchema>;
export type GetKpiRequest = z.infer<typeof GetKpiSchema>;
export type GenerateReportRequest = z.infer<typeof GenerateReportSchema>;