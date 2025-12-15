# Sentry Integration Guide for ExtraHand Payment Portal

This guide explains how to integrate Sentry error tracking into all microservices and the admin UI.

## 1. Create Sentry Projects

1. Sign up at [sentry.io](https://sentry.io)
2. Create an organization for "ExtraHand Payment Portal"
3. Create projects for each service:
   - `auth-service`
   - `payments-service`
   - `refunds-service`
   - `settlements-service`
   - `reporting-service`
   - `webhook-service`
   - `dispute-service`
   - `payouts-service`
   - `apikeys-service`
   - `admin-ui`

## 2. Install Sentry SDK

### For Node.js Services

Add to each service's `package.json`:

```bash
cd Adminportal/services/auth-service
npm install @sentry/node @sentry/profiling-node --save
```

### For Admin UI (Next.js)

```bash
cd Adminportal/admin-ui
npm install @sentry/nextjs --save
```

## 3. Configure Sentry in Each Service

### Create Sentry Configuration File

Create `src/config/sentry.ts` in each service:

```typescript
import * as Sentry from '@sentry/node';
import { ProfilingIntegration } from '@sentry/profiling-node';

export function initSentry() {
  if (process.env.NODE_ENV === 'production') {
    Sentry.init({
      dsn: process.env.SENTRY_DSN,
      environment: process.env.NODE_ENV || 'development',
      release: process.env.GIT_COMMIT || 'unknown',
      
      // Performance Monitoring
      tracesSampleRate: 0.1, // 10% of transactions
      
      // Profiling
      profilesSampleRate: 0.1, // 10% of transactions
      integrations: [
        new ProfilingIntegration(),
        new Sentry.Integrations.Http({ tracing: true }),
        new Sentry.Integrations.Express({ app: true }),
      ],
      
      // Error filtering
      beforeSend(event, hint) {
        // Don't send 404s
        if (event.exception?.values?.[0]?.value?.includes('404')) {
          return null;
        }
        return event;
      },
      
      // Tag errors with service name
      initialScope: {
        tags: {
          service: process.env.SERVICE_NAME || 'unknown-service',
        },
      },
    });
  }
}

export default Sentry;
```

### Update server.ts

Modify each service's `src/server.ts`:

```typescript
import express from 'express';
import * as Sentry from '@sentry/node';
import { initSentry } from './config/sentry';

// Initialize Sentry FIRST
initSentry();

const app = express();

// RequestHandler creates a separate execution context using domains
// so that every transaction/span/breadcrumb is attached to its own Hub instance
app.use(Sentry.Handlers.requestHandler());

// TracingHandler creates a trace for every incoming request
app.use(Sentry.Handlers.tracingHandler());

// ... existing middleware and routes ...

// The error handler must be before any other error middleware and after all controllers
app.use(Sentry.Handlers.errorHandler());

// ... existing error handler ...
```

## 4. Configure Sentry for Admin UI (Next.js)

### Create `sentry.client.config.ts`

```typescript
import * as Sentry from '@sentry/nextjs';

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NODE_ENV,
  
  tracesSampleRate: 0.1,
  
  beforeSend(event, hint) {
    // Don't send development errors
    if (process.env.NODE_ENV === 'development') {
      return null;
    }
    return event;
  },
  
  integrations: [
    new Sentry.BrowserTracing({
      tracePropagationTargets: [
        'localhost',
        /^https:\/\/api\.extrahand\.com/,
      ],
    }),
    new Sentry.Replay({
      maskAllText: true,
      blockAllMedia: true,
    }),
  ],
  
  replaysSessionSampleRate: 0.1,
  replaysOnErrorSampleRate: 1.0,
});
```

### Create `sentry.server.config.ts`

```typescript
import * as Sentry from '@sentry/nextjs';

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: 0.1,
});
```

### Create `sentry.edge.config.ts`

```typescript
import * as Sentry from '@sentry/nextjs';

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: 0.1,
});
```

### Update `next.config.js`

```javascript
const { withSentryConfig } = require('@sentry/nextjs');

const moduleExports = {
  // ... existing config ...
};

const sentryWebpackPluginOptions = {
  silent: true,
  org: 'extrahand',
  project: 'admin-ui',
};

module.exports = withSentryConfig(moduleExports, sentryWebpackPluginOptions);
```

## 5. Environment Variables

Add to each service's `.env`:

```bash
SENTRY_DSN=https://xxxxx@xxxxx.ingest.sentry.io/xxxxx
SERVICE_NAME=auth-service
GIT_COMMIT=${GITHUB_SHA}
```

For Next.js:

```bash
NEXT_PUBLIC_SENTRY_DSN=https://xxxxx@xxxxx.ingest.sentry.io/xxxxx
SENTRY_AUTH_TOKEN=your-sentry-auth-token
```

## 6. Manual Error Tracking

### Capture Exceptions

```typescript
import * as Sentry from '@sentry/node';

try {
  // ... your code ...
} catch (error) {
  Sentry.captureException(error, {
    tags: {
      section: 'payment-processing',
    },
    extra: {
      paymentId: payment.id,
      customerId: customer.id,
    },
  });
  throw error;
}
```

### Add Breadcrumbs

```typescript
Sentry.addBreadcrumb({
  category: 'payment',
  message: 'Payment initiated',
  level: 'info',
  data: {
    paymentId: payment.id,
    amount: payment.amount,
  },
});
```

### Set User Context

```typescript
Sentry.setUser({
  id: user.id,
  email: user.email,
  username: user.name,
});
```

## 7. Source Maps

### For Services

Add to package.json build script:

```json
{
  "scripts": {
    "build": "tsc && sentry-cli releases files $npm_package_version upload-sourcemaps ./dist"
  }
}
```

### For Next.js

Source maps are automatically uploaded by `@sentry/nextjs` if you set `SENTRY_AUTH_TOKEN`.

## 8. Alerts Configuration

### Create Alert Rules in Sentry

1. **High Error Rate**
   - Condition: Error count > 100 in 1 hour
   - Action: Email + Slack notification

2. **New Error**
   - Condition: First seen error
   - Action: Slack notification

3. **Performance Degradation**
   - Condition: P95 response time > 2s
   - Action: Email notification

4. **Payment Failures**
   - Condition: Error with tag `section=payment-processing`
   - Action: PagerDuty alert

## 9. Performance Monitoring

Enable performance monitoring in Sentry dashboard:

1. Go to Settings > Performance
2. Enable automatic instrumentation
3. Set sample rates (10% recommended)

Monitor:
- Transaction duration
- Database query performance
- HTTP request performance
- Redis operations

## 10. Kubernetes Secrets

Create Kubernetes secrets:

```bash
kubectl create secret generic sentry-credentials \
  --from-literal=auth-service-dsn="https://xxxxx@xxxxx.ingest.sentry.io/xxxxx" \
  --from-literal=payments-service-dsn="https://xxxxx@xxxxx.ingest.sentry.io/xxxxx" \
  --from-literal=admin-ui-dsn="https://xxxxx@xxxxx.ingest.sentry.io/xxxxx" \
  --namespace=extrahand-payment
```

Update deployment manifests:

```yaml
env:
- name: SENTRY_DSN
  valueFrom:
    secretKeyRef:
      name: sentry-credentials
      key: auth-service-dsn
```

## 11. GitHub Actions Integration

Add to CI/CD pipeline:

```yaml
- name: Create Sentry release
  uses: getsentry/action-release@v1
  env:
    SENTRY_AUTH_TOKEN: ${{ secrets.SENTRY_AUTH_TOKEN }}
    SENTRY_ORG: extrahand
    SENTRY_PROJECT: payments-service
  with:
    environment: production
    version: ${{ github.sha }}
```

## 12. Dashboard & Monitoring

### Key Metrics to Monitor

1. **Error Rate by Service**
2. **Performance Issues**
3. **User Impact** (affected users)
4. **Release Health**
5. **Payment Transaction Errors**

### Custom Dashboards

Create dashboards for:
- Payment Processing Errors
- API Performance
- Database Query Performance
- Third-party Integration Errors (Razorpay)

## 13. Best Practices

1. **Don't log sensitive data**
   - Filter PII before sending to Sentry
   - Use `beforeSend` to strip sensitive fields

2. **Set proper context**
   - Always add user context
   - Use tags for filtering
   - Add breadcrumbs for debugging

3. **Monitor sample rates**
   - Adjust based on volume
   - Higher for critical services

4. **Set up proper alerts**
   - Configure thresholds
   - Route to appropriate channels

5. **Regular review**
   - Triage errors weekly
   - Mark resolved issues
   - Track error trends

## 14. Cost Optimization

- Use sampling (10% for transactions)
- Filter out noise (404s, dev errors)
- Set data retention policies
- Use error grouping effectively

## Resources

- [Sentry Node.js Documentation](https://docs.sentry.io/platforms/node/)
- [Sentry Next.js Documentation](https://docs.sentry.io/platforms/javascript/guides/nextjs/)
- [Performance Monitoring Guide](https://docs.sentry.io/product/performance/)
