import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import { 
  errorHandler, 
  correlationIdMiddleware,
  logger,
  strictRateLimiter,
  defaultRateLimiter
} from '@extrahand/shared';
import authRoutes from './routes/auth.routes';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5001;

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:3002',
  credentials: true,
}));

// Apply strict rate limiting to the entire auth route (which includes login/registration)
app.use('/auth', strictRateLimiter);

// Apply default rate limiting to all other routes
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
    service: 'auth-service',
    timestamp: new Date().toISOString(),
  });
});

// Routes
app.use('/api', authRoutes);

// Error handling
app.use(errorHandler);

// Start server
app.listen(PORT, () => {
  logger.info(`Auth service listening on port ${PORT}`);
});

export default app;