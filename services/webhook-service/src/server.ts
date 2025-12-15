import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { 
  errorHandler, 
  correlationIdMiddleware, 
  logger, 
  defaultRateLimiter,
  razorpayIPWhitelist,
  webhookLimiter,
  addSecurityHeaders,
} from '@extrahand/shared';
import webhookRoutes from './routes/webhook.routes';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5006;

// Security middleware
app.use(helmet());
app.use(addSecurityHeaders);
app.use(cors());

// Health check (no rate limiting or IP restriction)
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', service: 'webhook-service', timestamp: new Date().toISOString() });
});

// Webhook-specific security
// 1. IP Allowlisting - Only Razorpay IPs
app.use('/api/webhooks', razorpayIPWhitelist);

// 2. Strict rate limiting for webhooks
app.use('/api/webhooks', webhookLimiter);

// 3. Parse JSON (raw body needed for signature verification)
app.use(express.json({
  verify: (req: any, res, buf) => {
    // Store raw body for signature verification
    req.rawBody = buf.toString('utf8');
  },
}));

// 4. Correlation ID
app.use(correlationIdMiddleware);

// Routes
app.use('/api', webhookRoutes);

// Error handling
app.use(errorHandler);

app.listen(PORT, () => {
  logger.info(`Webhook service listening on port ${PORT}`);
  logger.info('Security features enabled: IP allowlist, rate limiting, signature verification');
});

export default app;