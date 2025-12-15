import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { errorHandler, correlationIdMiddleware, authMiddleware, logger, defaultRateLimiter } from '@extrahand/shared';
import apiKeyRoutes from './routes/apikey.routes';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5010;

app.use(helmet());
app.use(cors());
app.use(defaultRateLimiter);
app.use(express.json());
app.use(correlationIdMiddleware);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    service: 'apikeys-service', 
    timestamp: new Date().toISOString() 
  });
});

// Protected routes
app.use('/api', authMiddleware, apiKeyRoutes);

// Error handling middleware
app.use(errorHandler);

app.listen(PORT, () => {
  logger.info(`API Keys service listening on port ${PORT}`);
});

export default app;