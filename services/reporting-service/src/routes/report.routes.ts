import { Router } from 'express';
import { ReportController } from '../controllers/report.controller';

const router = Router();
const reportController = new ReportController();

// Dashboard & Analytics
router.get('/reports/dashboard', reportController.getDashboardStats);
router.get('/reports/chart', reportController.getChartData);
router.get('/reports/kpi/:kpi', reportController.getKpi);

// Report Management
router.get('/reports/list', reportController.listReports);
router.post('/reports/generate', reportController.generateReport);
router.post('/reports/queue/:type', reportController.queueReport);

// Report Downloads
router.get('/reports/download/:id', reportController.downloadReport);
router.get('/reports/download/:id/signed-url', reportController.getSignedDownloadUrl);
router.get('/reports/download/signed/:token', reportController.downloadWithSignedUrl);

// Invoice Generation
router.post('/reports/invoice/:paymentId', reportController.generateInvoice);

export default router;