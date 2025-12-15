import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { errorHandler, correlationIdMiddleware, authMiddleware, logger, defaultRateLimiter } from '@extrahand/shared';
import payoutRoutes from './routes/payout.routes';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5008;

app.use(helmet());
app.use(cors());
app.use(defaultRateLimiter);
app.use(express.json());
app.use(correlationIdMiddleware);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    service: 'payouts-service', 
    timestamp: new Date().toISOString() 
  });
});

// Protected routes
app.use('/api', authMiddleware, payoutRoutes);

// Error handling middleware
app.use(errorHandler);

app.listen(PORT, () => {
  logger.info(`Payouts service listening on port ${PORT}`);
});

export default app;