#!/bin/bash

# Cloud Run Deployment Script for ExtraHand Payment Admin Portal
# This script deploys all microservices to Google Cloud Run

set -e

# Configuration
PROJECT_ID="${GOOGLE_CLOUD_PROJECT:-your-project-id}"
REGION="${REGION:-us-central1}"
VPC_CONNECTOR="extrahand-connector"
CLOUDSQL_INSTANCE="$PROJECT_ID:$REGION:extrahand-db"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}Starting deployment to Cloud Run${NC}"
echo "Project: $PROJECT_ID"
echo "Region: $REGION"
echo ""

# Function to deploy a service
deploy_service() {
  local SERVICE_NAME=$1
  local IMAGE=$2
  local PORT=$3
  local CPU=$4
  local MEMORY=$5
  local MIN_INSTANCES=$6
  local MAX_INSTANCES=$7
  local ENV_VARS=$8
  local SECRETS=$9
  
  echo -e "${YELLOW}Deploying $SERVICE_NAME...${NC}"
  
  gcloud run deploy $SERVICE_NAME \
    --image=$IMAGE \
    --region=$REGION \
    --platform=managed \
    --allow-unauthenticated \
    --cpu=$CPU \
    --memory=$MEMORY \
    --min-instances=$MIN_INSTANCES \
    --max-instances=$MAX_INSTANCES \
    --set-env-vars="$ENV_VARS" \
    --set-secrets="$SECRETS" \
    --vpc-connector=$VPC_CONNECTOR \
    --add-cloudsql-instances=$CLOUDSQL_INSTANCE \
    --timeout=300 \
    --concurrency=100 \
    --execution-environment=gen2
    
  if [ $? -eq 0 ]; then
    echo -e "${GREEN}✓ $SERVICE_NAME deployed successfully${NC}"
  else
    echo -e "${RED}✗ Failed to deploy $SERVICE_NAME${NC}"
    exit 1
  fi
  echo ""
}

# Deploy Auth Service
deploy_service \
  "auth-service" \
  "gcr.io/$PROJECT_ID/auth-service:latest" \
  "5001" \
  "1" \
  "512Mi" \
  "1" \
  "10" \
  "PORT=5001,NODE_ENV=production,LOG_LEVEL=info,RATE_LIMIT_WINDOW_MS=900000,RATE_LIMIT_MAX_REQUESTS=100" \
  "DATABASE_URL=database-url:latest,JWT_SECRET=jwt-secret:latest"

# Deploy Payments Service
deploy_service \
  "payments-service" \
  "gcr.io/$PROJECT_ID/payments-service:latest" \
  "5002" \
  "1" \
  "512Mi" \
  "2" \
  "10" \
  "PORT=5002,NODE_ENV=production,LOG_LEVEL=info,RATE_LIMIT_WINDOW_MS=900000,RATE_LIMIT_MAX_REQUESTS=100" \
  "DATABASE_URL=database-url:latest,JWT_SECRET=jwt-secret:latest,RAZORPAY_KEY_ID=razorpay-key-id:latest,RAZORPAY_KEY_SECRET=razorpay-key-secret:latest"

# Deploy Refunds Service
deploy_service \
  "refunds-service" \
  "gcr.io/$PROJECT_ID/refunds-service:latest" \
  "5003" \
  "1" \
  "512Mi" \
  "1" \
  "8" \
  "PORT=5003,NODE_ENV=production,LOG_LEVEL=info,RATE_LIMIT_WINDOW_MS=900000,RATE_LIMIT_MAX_REQUESTS=100" \
  "DATABASE_URL=database-url:latest,JWT_SECRET=jwt-secret:latest,RAZORPAY_KEY_ID=razorpay-key-id:latest,RAZORPAY_KEY_SECRET=razorpay-key-secret:latest"

# Deploy Settlements Service
deploy_service \
  "settlements-service" \
  "gcr.io/$PROJECT_ID/settlements-service:latest" \
  "5004" \
  "1" \
  "512Mi" \
  "1" \
  "8" \
  "PORT=5004,NODE_ENV=production,LOG_LEVEL=info,RATE_LIMIT_WINDOW_MS=900000,RATE_LIMIT_MAX_REQUESTS=100" \
  "DATABASE_URL=database-url:latest,JWT_SECRET=jwt-secret:latest,RAZORPAY_KEY_ID=razorpay-key-id:latest,RAZORPAY_KEY_SECRET=razorpay-key-secret:latest"

# Deploy Reporting Service
deploy_service \
  "reporting-service" \
  "gcr.io/$PROJECT_ID/reporting-service:latest" \
  "5005" \
  "2" \
  "1Gi" \
  "1" \
  "10" \
  "PORT=5005,NODE_ENV=production,LOG_LEVEL=info,RATE_LIMIT_WINDOW_MS=900000,RATE_LIMIT_MAX_REQUESTS=100" \
  "DATABASE_URL=database-url:latest,JWT_SECRET=jwt-secret:latest"

# Deploy Webhook Service
deploy_service \
  "webhook-service" \
  "gcr.io/$PROJECT_ID/webhook-service:latest" \
  "5006" \
  "1" \
  "512Mi" \
  "1" \
  "10" \
  "PORT=5006,NODE_ENV=production,LOG_LEVEL=info,RATE_LIMIT_WINDOW_MS=900000,RATE_LIMIT_MAX_REQUESTS=100" \
  "DATABASE_URL=database-url:latest,RAZORPAY_WEBHOOK_SECRET=razorpay-webhook-secret:latest"

# Deploy Dispute Service
deploy_service \
  "dispute-service" \
  "gcr.io/$PROJECT_ID/dispute-service:latest" \
  "5007" \
  "1" \
  "512Mi" \
  "1" \
  "8" \
  "PORT=5007,NODE_ENV=production,LOG_LEVEL=info,RATE_LIMIT_WINDOW_MS=900000,RATE_LIMIT_MAX_REQUESTS=100" \
  "DATABASE_URL=database-url:latest,JWT_SECRET=jwt-secret:latest,RAZORPAY_KEY_ID=razorpay-key-id:latest,RAZORPAY_KEY_SECRET=razorpay-key-secret:latest"

# Deploy Payouts Service
deploy_service \
  "payouts-service" \
  "gcr.io/$PROJECT_ID/payouts-service:latest" \
  "5008" \
  "1" \
  "512Mi" \
  "1" \
  "8" \
  "PORT=5008,NODE_ENV=production,LOG_LEVEL=info,RATE_LIMIT_WINDOW_MS=900000,RATE_LIMIT_MAX_REQUESTS=100" \
  "DATABASE_URL=database-url:latest,JWT_SECRET=jwt-secret:latest,RAZORPAY_KEY_ID=razorpay-key-id:latest,RAZORPAY_KEY_SECRET=razorpay-key-secret:latest"

# Deploy API Keys Service
deploy_service \
  "apikeys-service" \
  "gcr.io/$PROJECT_ID/apikeys-service:latest" \
  "5010" \
  "1" \
  "512Mi" \
  "1" \
  "5" \
  "PORT=5010,NODE_ENV=production,LOG_LEVEL=info,RATE_LIMIT_WINDOW_MS=900000,RATE_LIMIT_MAX_REQUESTS=100" \
  "DATABASE_URL=database-url:latest,JWT_SECRET=jwt-secret:latest"

# Deploy Admin UI (different configuration, no Cloud SQL)
echo -e "${YELLOW}Deploying admin-ui...${NC}"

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
  --set-secrets="NEXTAUTH_SECRET=nextauth-secret:latest,NEXT_PUBLIC_RAZORPAY_KEY_ID=razorpay-key-id:latest" \
  --timeout=300 \
  --concurrency=80 \
  --execution-environment=gen2

if [ $? -eq 0 ]; then
  echo -e "${GREEN}✓ admin-ui deployed successfully${NC}"
else
  echo -e "${RED}✗ Failed to deploy admin-ui${NC}"
  exit 1
fi

echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}All services deployed successfully!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo "Service URLs:"
gcloud run services list --platform=managed --region=$REGION --format="table(SERVICE,URL)"
