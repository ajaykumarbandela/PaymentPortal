# Cloud Run Deployment Guide

This guide covers deploying the ExtraHand Payment Admin Portal microservices to Google Cloud Run.

## Prerequisites

- Google Cloud Project with billing enabled
- `gcloud` CLI installed and authenticated
- Docker installed locally
- Cloud SQL (PostgreSQL) instance created
- Cloud Memorystore (Redis) instance created

## Architecture

Cloud Run services:
- auth-service (Port 5001)
- payments-service (Port 5002)
- refunds-service (Port 5003)
- settlements-service (Port 5004)
- reporting-service (Port 5005)
- webhook-service (Port 5006)
- dispute-service (Port 5007)
- payouts-service (Port 5008)
- apikeys-service (Port 5010)
- admin-ui (Port 3002)

## Step 1: Set Up Google Cloud Resources

```bash
# Set your project ID
export PROJECT_ID="your-project-id"
export REGION="us-central1"

gcloud config set project $PROJECT_ID

# Enable required APIs
gcloud services enable \
  run.googleapis.com \
  sqladmin.googleapis.com \
  redis.googleapis.com \
  secretmanager.googleapis.com \
  cloudscheduler.googleapis.com \
  logging.googleapis.com \
  monitoring.googleapis.com

# Create Cloud SQL instance (if not exists)
gcloud sql instances create extrahand-db \
  --database-version=POSTGRES_15 \
  --tier=db-custom-2-7680 \
  --region=$REGION \
  --storage-type=SSD \
  --storage-size=20GB \
  --backup-start-time=03:00 \
  --enable-bin-log \
  --maintenance-window-day=SUN \
  --maintenance-window-hour=04

# Create database
gcloud sql databases create extrahand_payment \
  --instance=extrahand-db

# Create Cloud Memorystore Redis instance
gcloud redis instances create extrahand-redis \
  --size=2 \
  --region=$REGION \
  --redis-version=redis_7_0 \
  --tier=standard
```

## Step 2: Configure Secrets

```bash
# Create secrets in Secret Manager
echo -n "your-jwt-secret-min-32-chars" | \
  gcloud secrets create jwt-secret --data-file=-

echo -n "your-razorpay-key-id" | \
  gcloud secrets create razorpay-key-id --data-file=-

echo -n "your-razorpay-key-secret" | \
  gcloud secrets create razorpay-key-secret --data-file=-

echo -n "your-razorpay-webhook-secret" | \
  gcloud secrets create razorpay-webhook-secret --data-file=-

echo -n "your-nextauth-secret" | \
  gcloud secrets create nextauth-secret --data-file=-

# Database connection string
echo -n "postgresql://user:password@/extrahand_payment?host=/cloudsql/$PROJECT_ID:$REGION:extrahand-db" | \
  gcloud secrets create database-url --data-file=-
```

## Step 3: Build and Push Docker Images

```bash
# Build all service images
cd Adminportal/services

# Auth Service
docker build -t gcr.io/$PROJECT_ID/auth-service:latest -f auth-service/Dockerfile auth-service
docker push gcr.io/$PROJECT_ID/auth-service:latest

# Payments Service
docker build -t gcr.io/$PROJECT_ID/payments-service:latest -f payments-service/Dockerfile payments-service
docker push gcr.io/$PROJECT_ID/payments-service:latest

# Refunds Service
docker build -t gcr.io/$PROJECT_ID/refunds-service:latest -f refunds-service/Dockerfile refunds-service
docker push gcr.io/$PROJECT_ID/refunds-service:latest

# Settlements Service
docker build -t gcr.io/$PROJECT_ID/settlements-service:latest -f settlements-service/Dockerfile settlements-service
docker push gcr.io/$PROJECT_ID/settlements-service:latest

# Reporting Service
docker build -t gcr.io/$PROJECT_ID/reporting-service:latest -f reporting-service/Dockerfile reporting-service
docker push gcr.io/$PROJECT_ID/reporting-service:latest

# Webhook Service
docker build -t gcr.io/$PROJECT_ID/webhook-service:latest -f webhook-service/Dockerfile webhook-service
docker push gcr.io/$PROJECT_ID/webhook-service:latest

# Dispute Service
docker build -t gcr.io/$PROJECT_ID/dispute-service:latest -f dispute-service/Dockerfile dispute-service
docker push gcr.io/$PROJECT_ID/dispute-service:latest

# Payouts Service
docker build -t gcr.io/$PROJECT_ID/payouts-service:latest -f payouts-service/Dockerfile payouts-service
docker push gcr.io/$PROJECT_ID/payouts-service:latest

# API Keys Service
docker build -t gcr.io/$PROJECT_ID/apikeys-service:latest -f apikeys-service/Dockerfile apikeys-service
docker push gcr.io/$PROJECT_ID/apikeys-service:latest

# Admin UI
cd ../admin-ui
docker build -t gcr.io/$PROJECT_ID/admin-ui:latest -f Dockerfile .
docker push gcr.io/$PROJECT_ID/admin-ui:latest
```

## Step 4: Deploy Services to Cloud Run

Use the deployment script:

```bash
chmod +x deployment/cloudrun/deploy-all.sh
./deployment/cloudrun/deploy-all.sh
```

Or deploy individually using the YAML configurations in `deployment/cloudrun/`.

## Step 5: Configure VPC Connector (for Redis & Cloud SQL)

```bash
# Create VPC connector for Cloud Run to access Redis and Cloud SQL
gcloud compute networks vpc-access connectors create extrahand-connector \
  --network=default \
  --region=$REGION \
  --range=10.8.0.0/28
```

## Step 6: Deploy Each Service

### Auth Service
```bash
gcloud run deploy auth-service \
  --image=gcr.io/$PROJECT_ID/auth-service:latest \
  --region=$REGION \
  --platform=managed \
  --allow-unauthenticated \
  --cpu=1 \
  --memory=512Mi \
  --min-instances=1 \
  --max-instances=10 \
  --set-env-vars="PORT=5001,NODE_ENV=production" \
  --set-secrets="DATABASE_URL=database-url:latest,JWT_SECRET=jwt-secret:latest" \
  --vpc-connector=extrahand-connector \
  --add-cloudsql-instances=$PROJECT_ID:$REGION:extrahand-db
```

### Payments Service
```bash
gcloud run deploy payments-service \
  --image=gcr.io/$PROJECT_ID/payments-service:latest \
  --region=$REGION \
  --platform=managed \
  --allow-unauthenticated \
  --cpu=1 \
  --memory=512Mi \
  --min-instances=1 \
  --max-instances=10 \
  --set-env-vars="PORT=5002,NODE_ENV=production" \
  --set-secrets="DATABASE_URL=database-url:latest,JWT_SECRET=jwt-secret:latest,RAZORPAY_KEY_ID=razorpay-key-id:latest,RAZORPAY_KEY_SECRET=razorpay-key-secret:latest" \
  --vpc-connector=extrahand-connector \
  --add-cloudsql-instances=$PROJECT_ID:$REGION:extrahand-db
```

### Admin UI
```bash
gcloud run deploy admin-ui \
  --image=gcr.io/$PROJECT_ID/admin-ui:latest \
  --region=$REGION \
  --platform=managed \
  --allow-unauthenticated \
  --cpu=2 \
  --memory=1Gi \
  --min-instances=1 \
  --max-instances=15 \
  --set-env-vars="PORT=3002,NODE_ENV=production,NEXT_PUBLIC_API_URL=https://api.extrahand.com" \
  --set-secrets="NEXTAUTH_SECRET=nextauth-secret:latest,NEXT_PUBLIC_RAZORPAY_KEY_ID=razorpay-key-id:latest"
```

## Step 7: Set Up Cloud Scheduler (for Scheduled Reports)

```bash
# Daily transactions report
gcloud scheduler jobs create http daily-transactions-report \
  --schedule="0 6 * * *" \
  --uri="https://reporting-service-xxx.run.app/api/reports/queue/daily_transactions" \
  --http-method=POST \
  --oidc-service-account-email=scheduler@$PROJECT_ID.iam.gserviceaccount.com

# Monthly settlements report
gcloud scheduler jobs create http monthly-settlements-report \
  --schedule="0 8 1 * *" \
  --uri="https://reporting-service-xxx.run.app/api/reports/queue/monthly_settlements" \
  --http-method=POST \
  --oidc-service-account-email=scheduler@$PROJECT_ID.iam.gserviceaccount.com
```

## Step 8: Configure Custom Domain

```bash
# Map custom domain to admin UI
gcloud run domain-mappings create \
  --service=admin-ui \
  --domain=admin.extrahand.com \
  --region=$REGION

# Create API gateway endpoint
gcloud run domain-mappings create \
  --service=payments-service \
  --domain=api.extrahand.com \
  --region=$REGION
```

## Step 9: Set Up Load Balancer (Optional)

For production, use a Load Balancer to route traffic to multiple services:

```bash
# Create backend services
# Create URL maps
# Configure SSL certificates
# See detailed guide in: deployment/cloudrun/loadbalancer-setup.md
```

## Environment Variables Reference

### Common to All Services
- `PORT` - Service port
- `NODE_ENV` - production
- `DATABASE_URL` - PostgreSQL connection string (secret)
- `JWT_SECRET` - JWT signing secret (secret)
- `REDIS_HOST` - Redis host (from Cloud Memorystore)
- `REDIS_PORT` - Redis port (default: 6379)

### Payment-related Services
- `RAZORPAY_KEY_ID` - Razorpay API key (secret)
- `RAZORPAY_KEY_SECRET` - Razorpay secret (secret)
- `RAZORPAY_WEBHOOK_SECRET` - Webhook verification (secret)

### Admin UI
- `NEXT_PUBLIC_API_URL` - Backend API URL
- `NEXTAUTH_URL` - NextAuth base URL
- `NEXTAUTH_SECRET` - NextAuth secret (secret)

## Monitoring & Logging

Cloud Run automatically provides:
- Request logs in Cloud Logging
- Metrics in Cloud Monitoring
- Error reporting in Error Reporting

Access logs:
```bash
gcloud logging read "resource.type=cloud_run_revision AND resource.labels.service_name=payments-service" --limit 50
```

## Autoscaling Configuration

Cloud Run automatically scales based on:
- Concurrent requests (default: 80 per instance)
- CPU utilization
- Memory usage

Configure autoscaling:
```bash
gcloud run services update payments-service \
  --region=$REGION \
  --concurrency=100 \
  --min-instances=2 \
  --max-instances=20 \
  --cpu-throttling \
  --cpu-boost
```

## Cost Optimization

1. **Use minimum instances wisely** - Set min-instances=1 for critical services only
2. **Configure concurrency** - Increase concurrency to reduce instance count
3. **Enable CPU allocation** - Use `--cpu-throttling` for cost savings
4. **Use appropriate CPU/memory** - Don't over-provision resources

## Rollback

```bash
# List revisions
gcloud run revisions list --service=payments-service --region=$REGION

# Rollback to specific revision
gcloud run services update-traffic payments-service \
  --to-revisions=payments-service-00001-abc=100 \
  --region=$REGION
```

## Troubleshooting

### Service won't start
```bash
# Check logs
gcloud logging read "resource.type=cloud_run_revision AND resource.labels.service_name=SERVICE_NAME" --limit 100

# Check service details
gcloud run services describe SERVICE_NAME --region=$REGION
```

### Can't connect to Cloud SQL
- Verify Cloud SQL instance is running
- Check VPC connector configuration
- Verify service account permissions
- Check DATABASE_URL secret

### Can't connect to Redis
- Verify Redis instance is running
- Check VPC connector configuration
- Verify REDIS_HOST is correct

## Security Best Practices

1. **Use Secret Manager** for all sensitive data
2. **Enable Binary Authorization** for image verification
3. **Use Service Accounts** with least privilege
4. **Enable VPC Service Controls** for data protection
5. **Configure IAM** properly for each service
6. **Enable Cloud Armor** for DDoS protection

## Next Steps

- Set up Cloud CDN for static assets
- Configure Cloud Armor for WAF
- Set up Cloud Trace for distributed tracing
- Enable Cloud Profiler for performance insights
- Configure alerting policies in Cloud Monitoring
