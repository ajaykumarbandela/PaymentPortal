# Security Implementation Guide

This document outlines the security measures implemented in the ExtraHand Payment Admin Portal.

## Rate Limiting

Rate limiting has been implemented across all microservices to protect against abuse and denial-of-service attacks. We use the `express-rate-limit` middleware with the following configurations:

### Default Rate Limiter
- **Window**: 15 minutes (900,000 ms)
- **Max Requests**: 100 per window
- **Applied to**: All services for general API protection

### Strict Rate Limiter
- **Window**: 15 minutes (900,000 ms)
- **Max Requests**: 5 per window
- **Applied to**: Auth service endpoints (login, registration) to prevent brute-force attacks

### Permissive Rate Limiter
- **Window**: 15 minutes (900,000 ms)
- **Max Requests**: 1000 per window
- **Applied to**: Public endpoints that require higher throughput

### Implementation Details

Each service imports the rate limiters from the shared library:

```typescript
import { defaultRateLimiter, strictRateLimiter, permissiveRateLimiter } from '@extrahand/shared';
```

Services then apply the appropriate rate limiter to their routes:

```typescript
// Apply strict rate limiting to sensitive endpoints
app.use('/auth', strictRateLimiter);

// Apply default rate limiting to all other routes
app.use(defaultRateLimiter);
```

Environment variables are used to configure rate limiting:
- `RATE_LIMIT_WINDOW_MS`: Window size in milliseconds
- `RATE_LIMIT_MAX_REQUESTS`: Maximum requests per window

## Authentication & Authorization

### JWT-Based Authentication
- Secure token generation with strong secrets
- Token expiration configuration
- Refresh token mechanism

### Role-Based Access Control (RBAC)
- Super Admin: Full access to all features
- Finance: Access to financial reports and transactions
- Support: Limited access to customer data and transaction details

## Input Validation

All API endpoints implement strict input validation using Zod schemas to prevent injection attacks and ensure data integrity.

## Audit Logging

All administrative actions are logged with:
- User identification
- IP address
- Timestamp
- Action details
- Request/response data (sanitized)

## CORS Configuration

Cross-Origin Resource Sharing is configured to only allow requests from trusted origins.

## Helmet.js Security

All services use Helmet.js middleware to set various HTTP headers for enhanced security:
- Content Security Policy
- Cross-site scripting protection
- Frameguard
- Hide powered-by
- HTTP Strict Transport Security
- Internet Explorer XSS filtering
- No-sniff
- Referrer-policy

## Environment Variable Protection

Sensitive configuration values are stored in environment variables and never committed to version control.

## Secure Dependencies

Regular dependency updates and security scanning are performed to ensure all packages are free from known vulnerabilities.

## Additional Security Recommendations

1. **HTTPS**: All services should be deployed behind HTTPS in production
2. **Database Security**: Use strong passwords and limit database permissions
3. **Network Security**: Implement firewall rules to restrict access to services
4. **Monitoring**: Set up alerts for unusual activity patterns
5. **Regular Audits**: Conduct periodic security audits and penetration testing