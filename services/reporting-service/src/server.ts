import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { errorHandler, correlationIdMiddleware, authMiddleware, logger, defaultRateLimiter } from '@extrahand/shared';
import reportRoutes from './routes/report.routes';
import { scheduleRecurringReports } from './workers/report-jobs';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5005;

app.use(helmet());
app.use(cors());
app.use(defaultRateLimiter);
app.use(express.json());
app.use(correlationIdMiddleware);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    service: 'reporting-service', 
    timestamp: new Date().toISOString() 
  });
});

// Protected routes
app.use('/api', authMiddleware, reportRoutes);

// Error handling middleware
app.use(errorHandler);

app.listen(PORT, async () => {
  logger.info(`Reporting service listening on port ${PORT}`);
  
  // Schedule recurring reports
  try {
    await scheduleRecurringReports();
    logger.info('Recurring reports scheduled successfully');
  } catch (error) {
    logger.error('Failed to schedule recurring reports', error);
  }
});

export default app;