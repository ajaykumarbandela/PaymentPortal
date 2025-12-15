# ExtraHand Payment Portal - Deployment Documentation

> **Complete deployment, monitoring, and DevOps setup for Google Cloud Platform**

## 📚 Documentation Index

### 🚀 Getting Started

1. **[DEVOPS_IMPLEMENTATION_SUMMARY.md](file:///e:/extrahanddummy/Adminportal/deployment/DEVOPS_IMPLEMENTATION_SUMMARY.md)**
   - Complete overview of what was built
   - Infrastructure overview
   - Quick start commands
   - Production readiness checklist

### 🏗️ Deployment Guides

2. **[DEPLOYMENT_GUIDE.md](file:///e:/extrahanddummy/Adminportal/deployment/DEPLOYMENT_GUIDE.md)**
   - Main deployment guide
   - Infrastructure setup
   - Kubernetes deployment
   - Step-by-step instructions

3. **[cloudrun/CLOUDRUN_DEPLOYMENT_GUIDE.md](file:///e:/extrahanddummy/Adminportal/deployment/cloudrun/CLOUDRUN_DEPLOYMENT_GUIDE.md)**
   - Cloud Run specific deployment
   - Serverless configuration
   - Automated deployment scripts

### ⚙️ Configuration & Optimization

4. **[DB_REDIS_TUNING_GUIDE.md](file:///e:/extrahanddummy/Adminportal/deployment/DB_REDIS_TUNING_GUIDE.md)**
   - PostgreSQL connection pool tuning
   - Redis configuration
   - Performance optimization
   - Monitoring queries

5. **[HEALTH_CHECKS_AUTOSCALING.md](file:///e:/extrahanddummy/Adminportal/deployment/HEALTH_CHECKS_AUTOSCALING.md)**
   - Health check implementation
   - Autoscaling configuration (HPA, VPA)
   - Load testing
   - Troubleshooting

### 📊 Monitoring & Observability

6. **[monitoring/SENTRY_SETUP_GUIDE.md](file:///e:/extrahanddummy/Adminportal/deployment/monitoring/SENTRY_SETUP_GUIDE.md)**
   - Sentry integration
   - Error tracking setup
   - Performance monitoring
   - Alert configuration

7. **Prometheus & Grafana**
   - `monitoring/prometheus.yml` - Prometheus configuration
   - `monitoring/alerts.yml` - Alert rules
   - `monitoring/grafana/` - Dashboard configurations
   - `k8s/monitoring/` - Kubernetes deployment manifests

### 🔒 Security & Compliance

8. **[../services/SECURITY.md](file:///e:/extrahanddummy/Adminportal/services/SECURITY.md)**
   - Security implementation
   - Rate limiting
   - Authentication & Authorization
   - Best practices

### 💾 Backup & Disaster Recovery

9. **[BACKUP_STRATEGY.md](file:///e:/extrahanddummy/Adminportal/deployment/BACKUP_STRATEGY.md)**
   - Automated backup strategy
   - Retention policies
   - Backup verification
   - Recovery procedures

10. **[DISASTER_RECOVERY_RUNBOOK.md](file:///e:/extrahanddummy/Adminportal/deployment/DISASTER_RECOVERY_RUNBOOK.md)**
    - Emergency response procedures
    - Recovery scenarios
    - Step-by-step runbooks
    - Communication templates

---

## 🗂️ Directory Structure

```
deployment/
├── README.md                           # This file
├── DEPLOYMENT_GUIDE.md                 # Main deployment guide
├── DEVOPS_IMPLEMENTATION_SUMMARY.md    # Complete summary
├── BACKUP_STRATEGY.md                  # Backup procedures
├── DISASTER_RECOVERY_RUNBOOK.md        # DR runbook
├── DB_REDIS_TUNING_GUIDE.md           # Database tuning
├── HEALTH_CHECKS_AUTOSCALING.md       # Health & scaling
├── docker-compose.yml                  # Local development
│
├── docker/                            # Docker configurations
│   ├── Dockerfile.service             # Generic service Dockerfile
│   └── Dockerfile.nextjs              # Next.js Dockerfile
│
├── k8s/                              # Kubernetes manifests
│   ├── namespace.yaml
│   ├── configmap.yaml
│   ├── production/
│   │   ├── auth-service.yaml
│   │   ├── payments-service.yaml
│   │   ├── admin-ui.yaml
│   │   ├── infrastructure.yaml
│   │   └── ...
│   └── monitoring/
│       ├── prometheus-deployment.yaml
│       └── grafana-deployment.yaml
│
├── cloudrun/                         # Cloud Run deployment
│   ├── CLOUDRUN_DEPLOYMENT_GUIDE.md
│   └── deploy-all.sh
│
├── monitoring/                       # Monitoring configs
│   ├── prometheus.yml
│   ├── alerts.yml
│   ├── SENTRY_SETUP_GUIDE.md
│   └── grafana/
│       └── payment-portal-overview.json
│
└── scripts/                          # Automation scripts
    └── automated-backup.sh           # Backup automation
```

---

## 🎯 Quick Reference

### Local Development

```bash
# Start all services locally
cd deployment
docker-compose up -d

# View logs
docker-compose logs -f payments-service

# Stop all services
docker-compose down
```

### Build Docker Images

```bash
# Build individual service
cd services/payments-service
docker build -t payments-service:latest .

# Build admin UI
cd admin-ui
docker build -t admin-ui:latest .
```

### Deploy to Kubernetes

```bash
# Apply all manifests
kubectl apply -f deployment/k8s/namespace.yaml
kubectl apply -f deployment/k8s/configmap.yaml
kubectl apply -f deployment/k8s/production/

# Check deployment status
kubectl get pods -n extrahand-payment
kubectl get svc -n extrahand-payment

# View logs
kubectl logs -f deployment/payments-service -n extrahand-payment
```

### Deploy to Cloud Run

```bash
# Run automated deployment
cd deployment/cloudrun
chmod +x deploy-all.sh
./deploy-all.sh

# Deploy single service
gcloud run deploy payments-service \
  --image=gcr.io/PROJECT_ID/payments-service:latest \
  --region=us-central1
```

### Monitoring

```bash
# Access Grafana (port-forward)
kubectl port-forward svc/grafana 3000:3000 -n monitoring
# Open http://localhost:3000

# Access Prometheus
kubectl port-forward svc/prometheus 9090:9090 -n monitoring

# View Cloud Logging
gcloud logging read "resource.type=cloud_run_revision" --limit 100
```

### Backups

```bash
# Run manual backup
./deployment/scripts/automated-backup.sh

# List backups
gsutil ls gs://extrahand-backups/postgres/daily/

# Download backup
gsutil cp gs://extrahand-backups/postgres/daily/BACKUP.dump /tmp/

# Restore backup
pg_restore --dbname=$DATABASE_URL /tmp/BACKUP.dump
```

---

## 🏗️ Deployment Options

### Option 1: Google Kubernetes Engine (GKE)

**Best for:**
- Full control over infrastructure
- Complex networking requirements
- Custom configurations

**Pros:**
- Complete Kubernetes features
- Fine-grained control
- Cost-effective at scale

**Cons:**
- More complex to manage
- Requires Kubernetes knowledge

**Guide:** [DEPLOYMENT_GUIDE.md](file:///e:/extrahanddummy/Adminportal/deployment/DEPLOYMENT_GUIDE.md)

### Option 2: Cloud Run

**Best for:**
- Serverless deployment
- Quick setup
- Auto-scaling to zero

**Pros:**
- Fully managed
- Pay per request
- Automatic HTTPS
- Zero ops

**Cons:**
- Cold starts
- Limited networking control
- Higher cost at high scale

**Guide:** [cloudrun/CLOUDRUN_DEPLOYMENT_GUIDE.md](file:///e:/extrahanddummy/Adminportal/deployment/cloudrun/CLOUDRUN_DEPLOYMENT_GUIDE.md)

---

## 🔐 Environment Variables

### Required Secrets

```bash
# Database
DATABASE_URL=postgresql://user:pass@host:5432/db

# JWT
JWT_SECRET=your-jwt-secret-min-32-chars

# Razorpay
RAZORPAY_KEY_ID=rzp_live_xxxxx
RAZORPAY_KEY_SECRET=xxxxx
RAZORPAY_WEBHOOK_SECRET=xxxxx

# NextAuth (for admin UI)
NEXTAUTH_SECRET=your-nextauth-secret
NEXTAUTH_URL=https://admin.extrahand.com

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=xxxxx

# Optional
SENTRY_DSN=https://xxx@xxx.ingest.sentry.io/xxx
```

### Configure in Kubernetes

```bash
# Create secrets
kubectl create secret generic db-credentials \
  --from-literal=database-url="$DATABASE_URL" \
  -n extrahand-payment

kubectl create secret generic razorpay-credentials \
  --from-literal=key-id="$RAZORPAY_KEY_ID" \
  --from-literal=key-secret="$RAZORPAY_KEY_SECRET" \
  --from-literal=webhook-secret="$RAZORPAY_WEBHOOK_SECRET" \
  -n extrahand-payment

kubectl create secret generic jwt-secret \
  --from-literal=secret="$JWT_SECRET" \
  -n extrahand-payment
```

### Configure in Cloud Run

```bash
# Store in Secret Manager
echo -n "$DATABASE_URL" | gcloud secrets create database-url --data-file=-
echo -n "$JWT_SECRET" | gcloud secrets create jwt-secret --data-file=-
```

---

## 📊 Monitoring Dashboards

### Grafana Dashboards

1. **Payment Portal Overview**
   - All services health
   - Request rates
   - Error rates
   - Response times
   - Payment metrics

2. **Database Performance**
   - Connection pool usage
   - Query performance
   - Slow queries
   - Transaction rate

3. **Redis Monitoring**
   - Memory usage
   - Cache hit rate
   - Command stats
   - Client connections

### Accessing Dashboards

```bash
# Port-forward Grafana
kubectl port-forward svc/grafana 3000:3000 -n monitoring

# Default credentials (change in production!)
# Username: admin
# Password: See grafana-credentials secret
```

---

## 🚨 Troubleshooting

### Service Not Starting

```bash
# Check pod status
kubectl get pods -n extrahand-payment

# View pod logs
kubectl logs -f POD_NAME -n extrahand-payment

# Describe pod for events
kubectl describe pod POD_NAME -n extrahand-payment

# Check service configuration
kubectl get svc -n extrahand-payment
```

### Database Connection Issues

```bash
# Test connection
psql $DATABASE_URL -c "SELECT 1"

# Check connection pool
psql $DATABASE_URL -c "SELECT count(*) FROM pg_stat_activity;"

# View active queries
psql $DATABASE_URL -c "SELECT * FROM pg_stat_activity WHERE state = 'active';"
```

### Redis Connection Issues

```bash
# Test connection
redis-cli -h $REDIS_HOST -p $REDIS_PORT ping

# Check memory
redis-cli -h $REDIS_HOST -p $REDIS_PORT INFO memory

# Monitor commands
redis-cli -h $REDIS_HOST -p $REDIS_PORT MONITOR
```

### Health Check Failures

```bash
# Test health endpoint directly
curl http://SERVICE_URL/health

# Check detailed health
curl http://SERVICE_URL/health/details

# Port-forward and test locally
kubectl port-forward svc/payments-service 5002:5002 -n extrahand-payment
curl http://localhost:5002/health
```

---

## 📞 Support & Resources

### Documentation

- Main project: `../README.md`
- Services: `../services/IMPLEMENTATION_SUMMARY.md`
- Reporting: `../services/reporting-service/REPORTING_GUIDE.md`

### External Resources

- [Google Cloud Documentation](https://cloud.google.com/docs)
- [Kubernetes Documentation](https://kubernetes.io/docs)
- [Docker Documentation](https://docs.docker.com)
- [Prometheus Documentation](https://prometheus.io/docs)
- [Grafana Documentation](https://grafana.com/docs)

### Community

- GitHub Issues: Report bugs and request features
- Team Slack: Internal team communication
- Email: devops@extrahand.com

---

## ✅ Pre-Deployment Checklist

Before deploying to production, ensure:

- [ ] All environment variables are set
- [ ] Secrets are configured in Secret Manager/K8s
- [ ] Database is provisioned and migrations are applied
- [ ] Redis instance is created
- [ ] Docker images are built and pushed
- [ ] Kubernetes manifests are reviewed
- [ ] Health checks are tested
- [ ] Monitoring is configured
- [ ] Alerts are set up
- [ ] Backup automation is enabled
- [ ] Disaster recovery procedures are documented
- [ ] Security scanning is enabled in CI/CD
- [ ] DNS records are configured
- [ ] SSL certificates are provisioned
- [ ] Load testing is completed

---

## 🎉 You're Ready to Deploy!

All components are production-ready. Choose your deployment option and follow the respective guide:

- **For Kubernetes:** See [DEPLOYMENT_GUIDE.md](file:///e:/extrahanddummy/Adminportal/deployment/DEPLOYMENT_GUIDE.md)
- **For Cloud Run:** See [cloudrun/CLOUDRUN_DEPLOYMENT_GUIDE.md](file:///e:/extrahanddummy/Adminportal/deployment/cloudrun/CLOUDRUN_DEPLOYMENT_GUIDE.md)

**Good luck with your deployment! 🚀**
