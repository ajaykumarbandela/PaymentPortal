import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { errorHandler, correlationIdMiddleware, logger, defaultRateLimiter } from '@extrahand/shared';
import refundRoutes from './routes/refund.routes';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5003;

app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:3002', credentials: true }));
app.use(defaultRateLimiter);
app.use(express.json());
app.use(correlationIdMiddleware);

app.get('/health', (req, res) => {
  res.json({ status: 'healthy', service: 'refunds-service', timestamp: new Date().toISOString() });
});

app.use('/api', refundRoutes);
app.use(errorHandler);

app.listen(PORT, () => {
  logger.info(`Refunds service listening on port ${PORT}`);
});

export default app;