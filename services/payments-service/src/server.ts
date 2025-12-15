import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import {
  errorHandler,
  correlationIdMiddleware,
  logger,
  defaultRateLimiter
} from '@extrahand/shared';
import paymentRoutes from './routes/payment.routes';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5002;

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:3002',
  credentials: true,
}));

// Rate limiting
app.use(defaultRateLimiter);

// Body parsing
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Correlation ID
app.use(correlationIdMiddleware);

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'payments-service',
    timestamp: new Date().toISOString(),
  });
});

// Routes
app.use('/api', paymentRoutes);

// Error handling
app.use(errorHandler);

// Start server
app.listen(PORT, () => {
  logger.info(`Payments service listening on port ${PORT}`);
});

export default app;