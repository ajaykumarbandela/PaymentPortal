import express from 'express';
import dotenv from 'dotenv';
import { errorHandler, requestLogger, correlationId } from '@extrahand/shared';
import webhookRoutes from './routes/webhook.routes.enhanced';

dotenv.config();

const app = express();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(correlationId);
app.use(requestLogger);

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'webhook-service',
    timestamp: new Date().toISOString(),
  });
});

// Routes
app.use('/api', webhookRoutes);

// Error handler
app.use(errorHandler);

const PORT = process.env.PORT || 5006;

app.listen(PORT, () => {
  console.log(`🚀 Webhook Service running on port ${PORT}`);
});

export default app;
