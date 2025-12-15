import { Request, Response } from 'express';
import { ReportService } from '../services/report.service';
import { asyncHandler } from '@extrahand/shared';
import { 
  GetDashboardStatsSchema, 
  GetChartDataSchema, 
  GetKpiSchema, 
  GenerateReportSchema 
} from '../dtos/report.dto';
import { queueReportGeneration } from '../workers/report-jobs';
import { ReportCacheService } from '../services/report-cache.service';
import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';

const reportService = new ReportService();

export class ReportController {
  /**
   * GET /reports/dashboard
   */
  getDashboardStats = asyncHandler(async (req: Request, res: Response) => {
    const query = GetDashboardStatsSchema.parse(req.query);
    const stats = await reportService.getDashboardStats(query);
    
    res.json({
      success: true,
      data: stats,
    });
  });

  /**
   * GET /reports/chart
   */
  getChartData = asyncHandler(async (req: Request, res: Response) => {
    const query = GetChartDataSchema.parse(req.query);
    const chartData = await reportService.getChartData(query);
    
    res.json({
      success: true,
      data: chartData,
    });
  });

  /**
   * GET /reports/kpi/:kpi
   */
  getKpi = asyncHandler(async (req: Request, res: Response) => {
    const query = GetKpiSchema.parse({
      ...req.query,
      kpi: req.params.kpi,
    });
    const kpiData = await reportService.getKpi(query);
    
    res.json({
      success: true,
      data: kpiData,
    });
  });

  /**
   * POST /reports/generate
   */
  generateReport = asyncHandler(async (req: Request, res: Response) => {
    const body = GenerateReportSchema.parse(req.body);
    const report = await reportService.generateReport(body);
    
    res.json({
      success: true,
      data: report,
    });
  });

  /**
   * GET /reports/download/:id
   */
  downloadReport = asyncHandler(async (req: Request, res: Response) => {
    const report = await reportService.getReportById(req.params.id);
    
    if (!report) {
      res.status(404).json({ success: false, error: 'Report not found' });
      return;
    }
    
    // Decode base64 content
    const content = Buffer.from(report.content, 'base64');
    
    res.setHeader('Content-Disposition', `attachment; filename=report-${report.id}.${report.format}`);
    res.setHeader('Content-Type', report.format === 'csv' ? 'text/csv' : 
                  report.format === 'json' ? 'application/json' : 'application/pdf');
    res.send(content);
  });

  /**
   * GET /reports/list
   */
  listReports = asyncHandler(async (req: Request, res: Response) => {
    const { type, status, page = 1, limit = 20 } = req.query;
    const reports = await reportService.listReports({
      type: type as string,
      status: status as string,
      page: Number(page),
      limit: Number(limit),
    });
    
    res.json({
      success: true,
      data: reports,
    });
  });

  /**
   * POST /reports/queue/:type
   */
  queueReport = asyncHandler(async (req: Request, res: Response) => {
    const { type } = req.params;
    const options = req.body;
    
    const jobId = await queueReportGeneration(type, options);
    
    res.json({
      success: true,
      data: {
        jobId,
        message: `Report generation queued successfully`,
      },
    });
  });

  /**
   * GET /reports/download/:id/signed-url
   */
  getSignedDownloadUrl = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const { expiresIn = 3600 } = req.query; // Default 1 hour
    
    const report = await reportService.getReportById(id);
    if (!report) {
      res.status(404).json({ success: false, error: 'Report not found' });
      return;
    }
    
    // Generate signed URL token
    const token = crypto.randomBytes(32).toString('hex');
    const expiry = Date.now() + Number(expiresIn) * 1000;
    
    // Store token in cache with expiry
    const cacheKey = `signed-url:${token}`;
    await ReportCacheService.set(cacheKey, { reportId: id }, Number(expiresIn));
    
    const signedUrl = `${process.env.APP_URL || 'http://localhost:5005'}/api/reports/download/signed/${token}`;
    
    res.json({
      success: true,
      data: {
        url: signedUrl,
        expiresAt: new Date(expiry).toISOString(),
      },
    });
  });

  /**
   * GET /reports/download/signed/:token
   */
  downloadWithSignedUrl = asyncHandler(async (req: Request, res: Response) => {
    const { token } = req.params;
    
    // Validate token
    const cacheKey = `signed-url:${token}`;
    const tokenData = await ReportCacheService.get(cacheKey);
    
    if (!tokenData) {
      res.status(401).json({ success: false, error: 'Invalid or expired token' });
      return;
    }
    
    // Get report
    const report = await reportService.getReportById(tokenData.reportId);
    if (!report) {
      res.status(404).json({ success: false, error: 'Report not found' });
      return;
    }
    
    // Decode base64 content
    const content = Buffer.from(report.content, 'base64');
    
    // Set headers and send file
    res.setHeader('Content-Disposition', `attachment; filename=report-${report.id}.${report.format}`);
    res.setHeader('Content-Type', report.format === 'csv' ? 'text/csv' : 
                  report.format === 'json' ? 'application/json' : 'application/pdf');
    res.send(content);
    
    // Invalidate token after use (one-time use)
    await ReportCacheService.delete(cacheKey);
  });

  /**
   * POST /reports/invoice/:paymentId
   */
  generateInvoice = asyncHandler(async (req: Request, res: Response) => {
    const { paymentId } = req.params;
    
    const jobId = await queueReportGeneration('payment_invoice', { paymentId });
    
    res.json({
      success: true,
      data: {
        jobId,
        message: `Invoice generation queued successfully`,
      },
    });
  });
}