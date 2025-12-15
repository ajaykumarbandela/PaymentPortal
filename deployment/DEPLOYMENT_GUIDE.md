# Production Deployment Guide - ExtraHand Payment Admin Portal

## 🚀 Deployment Overview

This guide covers the complete production deployment of the ExtraHand Payment Admin Portal on Google Cloud Platform (GCP).

## Architecture

- **Platform**: Google Kubernetes Engine (GKE)
- **Container Registry**: Google Container Registry (GCR)
- **Database**: Neon PostgreSQL (managed)
- **Cache**: Google Cloud Memorystore for Redis
- **Monitoring**: Prometheus + Grafana
- **Error Tracking**: Sentry
- **CI/CD**: GitHub Actions

## Prerequisites

### Required Tools
```bash
# Install gcloud CLI
curl https://sdk.cloud.google.com | bash
exec -l $SHELL
gcloud init

# Install kubectl
gcloud components install kubectl

# Install Helm
curl https://raw.githubusercontent.com/helm/helm/main/scripts/get-helm-3 | bash

# Install Docker
# Follow: https://docs.docker.com/get-docker/
```

### GCP Setup
```bash
# Set project
export PROJECT_ID="your-project-id"
gcloud config set project $PROJECT_ID

# Enable required APIs
gcloud services enable \
  container.googleapis.com \
  containerregistry.googleapis.com \
  compute.googleapis.com \
  sql.googleapis.com \
  redis.googleapis.com \
  secretmanager.googleapis.com \
  monitoring.googleapis.com \
  logging.googleapis.com
```

## Step 1: Infrastructure Setup

### Create GKE Cluster
```bash
# Create production cluster
gcloud container clusters create extrahand-cluster \
  --zone us-central1-a \
  --num-nodes 3 \
  --machine-type n1-standard-2 \
  --disk-size 50 \
  --disk-type pd-standard \
  --enable-autoscaling \
  --min-nodes 3 \
  --max-nodes 10 \
  --enable-autorepair \
  --enable-autoupgrade \
  --enable-stackdriver-kubernetes \
  --addons HorizontalPodAutoscaling,HttpLoadBalancing,GcePersistentDiskCsiDriver \
  --workload-pool=$PROJECT_ID.svc.id.goog \
  --enable-shielded-nodes \
  --shielded-secure-boot \
  --shielded-integrity-monitoring

# Get credentials
gcloud container clusters get-credentials extrahand-cluster --zone us-central1-a
```

### Setup Cloud Memorystore (Redis)
```bash
# Create Redis instance
gcloud redis instances create extrahand-redis \
  --size=5 \
  --region=us-central1 \
  --redis-version=redis_7_0 \
  --tier=standard \
  --replica-count=1 \
  --enable-auth \
  --persistence-mode=rdb \
  --rdb-snapshot-period=12h

# Get Redis details
gcloud redis instances describe extrahand-redis --region=us-central1
```

### Setup Neon PostgreSQL
```bash
# 1. Sign up at https://neon.tech
# 2. Create a new project: "extrahand-production"
# 3. Create database: "extrahand_admin"
# 4. Note the connection string
```

## Step 2: Secrets Management

### Create Secrets in Google Secret Manager
```bash
# Database URL
echo -n "postgresql://user:pass@host:5432/db" | \
  gcloud secrets create database-url --data-file=-

# JWT Secret
openssl rand -base64 32 | \
  gcloud secrets create jwt-secret --data-file=-

# Razorpay Keys
echo -n "rzp_live_xxxxx" | \
  gcloud secrets create razorpay-key-id --data-file=-
echo -n "your_secret_key" | \
  gcloud secrets create razorpay-key-secret --data-file=-
echo -n "whsec_xxxxx" | \
  gcloud secrets create razorpay-webhook-secret --data-file=-

# Sentry DSN
echo -n "https://xxxxx@sentry.io/xxxxx" | \
  gcloud secrets create sentry-dsn --data-file=-
```

### Grant Access to GKE
```bash
# Create service account
gcloud iam service-accounts create gke-workload-sa \
  --display-name "GKE Workload Service Account"

# Grant secret access
for secret in database-url jwt-secret razorpay-key-id razorpay-key-secret razorpay-webhook-secret sentry-dsn; do
  gcloud secrets add-iam-policy-binding $secret \
    --member "serviceAccount:gke-workload-sa@$PROJECT_ID.iam.gserviceaccount.com" \
    --role "roles/secretmanager.secretAccessor"
done
```

## Step 3: Deploy Kubernetes Resources

### Update ConfigMaps and Secrets
```bash
# Update secrets with actual values
cd deployment/k8s

# Edit configmap.yaml with your values
kubectl apply -f namespace.yaml
kubectl apply -f configmap.yaml
```

### Deploy Services
```bash
# Deploy all production services
kubectl apply -f production/ --recursive

# Verify deployments
kubectl get pods -n production
kubectl get services -n production
kubectl get hpa -n production
```

## Step 4: Setup Load Balancer & Ingress

### Install Nginx Ingress Controller
```bash
helm repo add ingress-nginx https://kubernetes.github.io/ingress-nginx
helm repo update

helm install ingress-nginx ingress-nginx/ingress-nginx \
  --namespace ingress-nginx \
  --create-namespace \
  --set controller.service.type=LoadBalancer \
  --set controller.metrics.enabled=true \
  --set controller.podAnnotations."prometheus\.io/scrape"=true \
  --set controller.podAnnotations."prometheus\.io/port"=10254
```

### Configure SSL Certificate
```bash
# Install cert-manager
kubectl apply -f https://github.com/cert-manager/cert-manager/releases/download/v1.13.0/cert-manager.yaml

# Create ClusterIssuer
kubectl apply -f - <<EOF
apiVersion: cert-manager.io/v1
kind: ClusterIssuer
metadata:
  name: letsencrypt-prod
spec:
  acme:
    server: https://acme-v02.api.letsencrypt.org/directory
    email: admin@extrahand.com
    privateKeySecretRef:
      name: letsencrypt-prod
    solvers:
    - http01:
        ingress:
          class: nginx
EOF
```

### Create Ingress Resource
```bash
kubectl apply -f - <<EOF
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: extrahand-ingress
  namespace: production
  annotations:
    kubernetes.io/ingress.class: nginx
    cert-manager.io/cluster-issuer: letsencrypt-prod
    nginx.ingress.kubernetes.io/ssl-redirect: "true"
    nginx.ingress.kubernetes.io/rate-limit: "100"
spec:
  tls:
  - hosts:
    - admin.extrahand.com
    - api.extrahand.com
    secretName: extrahand-tls
  rules:
  - host: admin.extrahand.com
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: admin-ui
            port:
              number: 80
  - host: api.extrahand.com
    http:
      paths:
      - path: /auth
        pathType: Prefix
        backend:
          service:
            name: auth-service
            port:
              number: 80
      - path: /payments
        pathType: Prefix
        backend:
          service:
            name: payments-service
            port:
              number: 80
      - path: /refunds
        pathType: Prefix
        backend:
          service:
            name: refunds-service
            port:
              number: 80
      - path: /reports
        pathType: Prefix
        backend:
          service:
            name: reporting-service
            port:
              number: 80
EOF
```

## Step 5: Setup Monitoring

### Deploy Prometheus & Grafana
```bash
# Deploy monitoring stack
kubectl create namespace monitoring

# Deploy Prometheus
kubectl apply -f deployment/monitoring/prometheus.yml -n monitoring

# Deploy Grafana
kubectl apply -f deployment/monitoring/grafana/ -n monitoring

# Port forward to access Grafana
kubectl port-forward -n monitoring svc/grafana 3001:80
# Access: http://localhost:3001
# Default: admin/admin
```

### Setup Sentry
```bash
# Install Sentry SDK in services (already done in package.json)
# Configure DSN in secrets

# Test error tracking
curl -X POST https://api.extrahand.com/test-error
```

## Step 6: Database Migration

### Run Prisma Migrations
```bash
# From local machine
export DATABASE_URL="your-neon-connection-string"
npx prisma migrate deploy
npx prisma db seed  # If you have seed data

# Or from a Kubernetes job
kubectl apply -f - <<EOF
apiVersion: batch/v1
kind: Job
metadata:
  name: db-migration
  namespace: production
spec:
  template:
    spec:
      containers:
      - name: migrate
        image: gcr.io/$PROJECT_ID/auth-service:latest
        command: ["npx", "prisma", "migrate", "deploy"]
        env:
        - name: DATABASE_URL
          valueFrom:
            secretKeyRef:
              name: app-secrets
              key: DATABASE_URL
      restartPolicy: Never
  backoffLimit: 3
EOF
```

## Step 7: Configure GitHub Actions

### Setup GitHub Secrets
Go to repository Settings → Secrets and add:

```
GCP_PROJECT_ID=your-project-id
GCP_SA_KEY=<base64-encoded-service-account-key>
NEXT_PUBLIC_API_URL=https://api.extrahand.com
CODECOV_TOKEN=<your-codecov-token>
SENTRY_ORG=<your-sentry-org>
SENTRY_AUTH_TOKEN=<your-sentry-token>
SLACK_WEBHOOK=<your-slack-webhook>
```

### Create Service Account for CI/CD
```bash
# Create service account
gcloud iam service-accounts create github-actions \
  --display-name "GitHub Actions CI/CD"

# Grant permissions
gcloud projects add-iam-policy-binding $PROJECT_ID \
  --member="serviceAccount:github-actions@$PROJECT_ID.iam.gserviceaccount.com" \
  --role="roles/container.developer"

gcloud projects add-iam-policy-binding $PROJECT_ID \
  --member="serviceAccount:github-actions@$PROJECT_ID.iam.gserviceaccount.com" \
  --role="roles/storage.admin"

# Create and download key
gcloud iam service-accounts keys create github-actions-key.json \
  --iam-account=github-actions@$PROJECT_ID.iam.gserviceaccount.com

# Base64 encode and add to GitHub secrets
cat github-actions-key.json | base64
```

## Step 8: DNS Configuration

```bash
# Get ingress IP
kubectl get ingress extrahand-ingress -n production

# Add DNS records:
# A    admin.extrahand.com    -> INGRESS_IP
# A    api.extrahand.com      -> INGRESS_IP
```

## Step 9: Initial Deployment

### Build and Push Images
```bash
# Build all services
for service in auth-service payments-service refunds-service settlements-service reporting-service webhook-service admin-ui; do
  docker build \
    -t gcr.io/$PROJECT_ID/$service:v1.0.0 \
    -f deployment/docker/Dockerfile.$service \
    .
  docker push gcr.io/$PROJECT_ID/$service:v1.0.0
done
```

### Deploy
```bash
# Update image tags in deployment files
kubectl set image deployment/* *=gcr.io/$PROJECT_ID/*:v1.0.0 -n production

# Wait for rollout
kubectl rollout status deployment -n production
```

## Step 10: Verification

### Health Checks
```bash
# Check all pods are running
kubectl get pods -n production

# Check services
curl https://api.extrahand.com/auth/health
curl https://api.extrahand.com/payments/health
curl https://admin.extrahand.com

# Check logs
kubectl logs -f deployment/auth-service -n production
```

### Monitoring
```bash
# Access Grafana
kubectl port-forward -n monitoring svc/grafana 3001:80

# Access Prometheus
kubectl port-forward -n monitoring svc/prometheus 9090:9090
```

## Maintenance

### Updating Services
```bash
# Rolling update
kubectl set image deployment/auth-service \
  auth-service=gcr.io/$PROJECT_ID/auth-service:v1.1.0 \
  -n production

# Monitor rollout
kubectl rollout status deployment/auth-service -n production

# Rollback if needed
kubectl rollout undo deployment/auth-service -n production
```

### Scaling
```bash
# Manual scaling
kubectl scale deployment auth-service --replicas=5 -n production

# Update HPA
kubectl patch hpa auth-service-hpa -n production \
  --patch '{"spec":{"maxReplicas":15}}'
```

### Backup (Covered in BACKUP_STRATEGY.md)

## Troubleshooting

### Pod not starting
```bash
kubectl describe pod <pod-name> -n production
kubectl logs <pod-name> -n production
```

### Service not accessible
```bash
kubectl get svc -n production
kubectl get endpoints -n production
kubectl describe ingress extrahand-ingress -n production
```

### High resource usage
```bash
kubectl top nodes
kubectl top pods -n production
```

## Security Checklist

- [ ] All secrets in Google Secret Manager
- [ ] HTTPS enabled with valid certificate
- [ ] Network policies configured
- [ ] Pod security policies enabled
- [ ] RBAC configured
- [ ] Container security scanning enabled
- [ ] Regular security updates scheduled
- [ ] Audit logging enabled
- [ ] Backup verification completed

## Next Steps

1. Setup alerting (PagerDuty/Opsgenie)
2. Configure log aggregation (Cloud Logging/ELK)
3. Setup disaster recovery plan
4. Performance testing
5. Load testing
6. Security audit
7. Documentation update
8. Team training

---

For detailed backup strategy, see [BACKUP_STRATEGY.md](./BACKUP_STRATEGY.md)
For monitoring guide, see [MONITORING_GUIDE.md](./MONITORING_GUIDE.md)
