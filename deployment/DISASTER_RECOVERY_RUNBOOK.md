# Disaster Recovery Runbook

## 🚨 Emergency Contact Information

**On-Call Team:**
- Primary: devops-oncall@extrahand.com
- Secondary: platform-team@extrahand.com
- Manager: engineering-manager@extrahand.com

**External Support:**
- Google Cloud Support: [Support Portal](https://cloud.google.com/support)
- Neon Support: support@neon.tech
- Razorpay Support: support@razorpay.com

## 🎯 Recovery Objectives

- **RTO (Recovery Time Objective)**: 1 hour
- **RPO (Recovery Point Objective)**: 5 minutes
- **Maximum Acceptable Downtime**: 4 hours

## Disaster Scenarios & Response

### Scenario 1: Complete Database Loss

**Symptoms:**
- Database connection errors across all services
- Unable to query PostgreSQL
- Data corruption detected

**Recovery Steps:**

1. **Assess the Situation** (5 minutes)
   ```bash
   # Check database status
   psql $DATABASE_URL -c "SELECT 1"
   
   # Check Neon dashboard
   neonctl projects list
   neonctl branches list --project-id PROJECT_ID
   ```

2. **Determine Recovery Point** (5 minutes)
   ```bash
   # List available backups
   gsutil ls gs://extrahand-backups/postgres/daily/
   
   # Check latest backup timestamp
   gsutil cat gs://extrahand-backups/manifests/manifest_latest.json
   ```

3. **Create Recovery Branch** (10 minutes)
   ```bash
   # For Neon PITR
   neonctl branches create \
     --project-id PROJECT_ID \
     --name disaster-recovery-$(date +%Y%m%d_%H%M) \
     --timestamp "2024-01-15T10:30:00Z"  # Use latest known good time
   
   # Get connection string
   neonctl connection-string disaster-recovery-TIMESTAMP
   ```

4. **Alternative: Restore from Backup** (20 minutes)
   ```bash
   # Download latest backup
   gsutil cp gs://extrahand-backups/postgres/daily/postgres_LATEST.dump /tmp/
   
   # Create new database
   createdb extrahand_recovery
   
   # Restore backup
   pg_restore \
     --dbname=postgresql://user:pass@host/extrahand_recovery \
     --jobs=4 \
     --verbose \
     /tmp/postgres_LATEST.dump
   
   # Verify data
   psql postgresql://user:pass@host/extrahand_recovery \
     -c "SELECT COUNT(*) FROM payments;"
   ```

5. **Update Service Configuration** (10 minutes)
   ```bash
   # Update Kubernetes secrets
   kubectl create secret generic db-credentials \
     --from-literal=database-url="NEW_CONNECTION_STRING" \
     --dry-run=client -o yaml | kubectl apply -f -
   
   # Restart all services
   kubectl rollout restart deployment -n extrahand-payment
   
   # Watch rollout status
   kubectl rollout status deployment/payments-service -n extrahand-payment
   ```

6. **Verify Services** (10 minutes)
   ```bash
   # Check health endpoints
   for service in auth payments refunds settlements reporting webhook; do
     curl -f https://api.extrahand.com/${service}/health || echo "${service} FAILED"
   done
   
   # Test critical flows
   curl -X POST https://api.extrahand.com/api/payments/test
   ```

7. **Monitor & Validate** (Ongoing)
   - Check Grafana dashboards
   - Monitor error rates in Sentry
   - Verify payment processing
   - Check data consistency

**Estimated Total Time: 60 minutes**

---

### Scenario 2: Redis/Cache Failure

**Symptoms:**
- Slow response times
- Redis connection errors
- Cache miss rate 100%

**Recovery Steps:**

1. **Assess Impact** (5 minutes)
   ```bash
   # Test Redis connection
   redis-cli -h REDIS_HOST ping
   
   # Check Cloud Memorystore status
   gcloud redis instances describe extrahand-redis --region=us-central1
   ```

2. **Services Will Degrade Gracefully**
   - Application designed to work without Redis
   - Performance will be slower but functional
   - No immediate action required for service availability

3. **Restore Redis** (15 minutes)
   ```bash
   # Option A: Cloud Memorystore restore
   gcloud redis instances import extrahand-redis \
     --source=gs://extrahand-backups/redis/LATEST/redis-export.rdb \
     --region=us-central1
   
   # Option B: Create new instance
   gcloud redis instances create extrahand-redis-new \
     --size=2 \
     --region=us-central1 \
     --redis-version=redis_7_0
   
   # Import data
   gcloud redis instances import extrahand-redis-new \
     --source=gs://extrahand-backups/redis/LATEST/redis-export.rdb \
     --region=us-central1
   ```

4. **Update Services** (10 minutes)
   ```bash
   # Update ConfigMap with new Redis host
   kubectl edit configmap app-config -n extrahand-payment
   
   # Rolling restart
   kubectl rollout restart deployment -n extrahand-payment
   ```

5. **Warm Cache** (10 minutes)
   ```bash
   # Run cache warming script
   node scripts/warm-cache.js
   ```

**Estimated Total Time: 40 minutes**

---

### Scenario 3: Complete Kubernetes Cluster Failure

**Symptoms:**
- All services down
- Cannot access cluster
- kubectl commands failing

**Recovery Steps:**

1. **Create New GKE Cluster** (15 minutes)
   ```bash
   gcloud container clusters create extrahand-recovery \
     --region=us-central1 \
     --num-nodes=3 \
     --machine-type=n1-standard-4 \
     --enable-autoscaling \
     --min-nodes=3 \
     --max-nodes=10
   
   # Get credentials
   gcloud container clusters get-credentials extrahand-recovery --region=us-central1
   ```

2. **Restore Kubernetes Resources** (20 minutes)
   ```bash
   # Download latest K8s backup
   gsutil cp gs://extrahand-backups/k8s/k8s_LATEST.tar.gz /tmp/
   tar -xzf /tmp/k8s_LATEST.tar.gz -C /tmp/
   
   # Apply namespaces first
   kubectl apply -f deployment/k8s/namespace.yaml
   
   # Apply ConfigMaps and Secrets
   kubectl apply -f /tmp/k8s_LATEST/configmaps.yaml
   kubectl apply -f /tmp/k8s_LATEST/secrets.yaml
   
   # Apply deployments
   kubectl apply -f deployment/k8s/production/
   ```

3. **Deploy Services** (15 minutes)
   ```bash
   # Use deployment script
   cd deployment/k8s
   kubectl apply -f production/infrastructure.yaml
   kubectl apply -f production/auth-service.yaml
   kubectl apply -f production/payments-service.yaml
   kubectl apply -f production/admin-ui.yaml
   # ... repeat for all services
   ```

4. **Verify Deployments** (10 minutes)
   ```bash
   # Check all pods
   kubectl get pods -n extrahand-payment
   
   # Check services
   kubectl get svc -n extrahand-payment
   
   # Test endpoints
   kubectl port-forward svc/payments-service 5002:5002 -n extrahand-payment
   curl localhost:5002/health
   ```

**Estimated Total Time: 60 minutes**

---

### Scenario 4: Complete Cloud Region Failure

**Symptoms:**
- All GCP services in region unavailable
- Cannot access any resources
- Multi-service outage

**Recovery Steps:**

1. **Activate DR Region** (Immediate)
   ```bash
   # Switch to DR region (pre-configured)
   gcloud config set compute/region us-east1
   ```

2. **Deploy to Secondary Region** (30 minutes)
   ```bash
   # Run deployment in secondary region
   export REGION=us-east1
   ./deployment/cloudrun/deploy-all.sh
   ```

3. **Restore Database in Secondary Region** (20 minutes)
   ```bash
   # Create Neon branch in different region
   neonctl branches create \
     --project-id PROJECT_ID \
     --name dr-recovery-$(date +%Y%m%d) \
     --parent main
   
   # Or restore from backup
   pg_restore --dbname=NEW_DATABASE_URL /path/to/backup.dump
   ```

4. **Update DNS** (5 minutes)
   ```bash
   # Update Cloud DNS to point to new region
   gcloud dns record-sets update api.extrahand.com \
     --rrdatas="NEW_IP_ADDRESS" \
     --type=A \
     --zone=extrahand-zone
   ```

5. **Verify All Services** (15 minutes)
   - Test all API endpoints
   - Verify payment processing
   - Check admin UI access
   - Monitor error rates

**Estimated Total Time: 70 minutes**

---

### Scenario 5: Data Corruption

**Symptoms:**
- Incorrect data in database
- Inconsistent transaction records
- Failed payment reconciliation

**Recovery Steps:**

1. **Stop Write Operations** (Immediate)
   ```bash
   # Scale down services that write data
   kubectl scale deployment payments-service --replicas=0 -n extrahand-payment
   kubectl scale deployment webhook-service --replicas=0 -n extrahand-payment
   ```

2. **Identify Corruption Scope** (15 minutes)
   ```sql
   -- Check for data anomalies
   SELECT DATE(created_at), COUNT(*) 
   FROM payments 
   WHERE created_at > NOW() - INTERVAL '24 hours'
   GROUP BY DATE(created_at);
   
   -- Check for duplicate records
   SELECT razorpay_payment_id, COUNT(*) 
   FROM payments 
   GROUP BY razorpay_payment_id 
   HAVING COUNT(*) > 1;
   ```

3. **Determine Recovery Point** (10 minutes)
   ```bash
   # List recent backups
   gsutil ls -l gs://extrahand-backups/postgres/daily/ | tail -20
   
   # Find backup before corruption
   # Based on manifest timestamps
   gsutil cat gs://extrahand-backups/manifests/manifest_20240115_020000.json
   ```

4. **Restore to Separate Database** (20 minutes)
   ```bash
   # Create recovery database
   createdb extrahand_recovery
   
   # Restore backup
   pg_restore \
     --dbname=postgresql://user:pass@host/extrahand_recovery \
     --jobs=4 \
     /tmp/postgres_BEFORE_CORRUPTION.dump
   ```

5. **Extract Good Data** (30 minutes)
   ```sql
   -- Connect to recovery database
   \c extrahand_recovery
   
   -- Export uncorrupted data
   \copy (SELECT * FROM payments WHERE created_at < '2024-01-15 10:00:00') 
     TO '/tmp/good_payments.csv' CSV HEADER;
   
   -- Connect to production
   \c extrahand_payment
   
   -- Delete corrupted data
   DELETE FROM payments WHERE created_at >= '2024-01-15 10:00:00';
   
   -- Import good data
   \copy payments FROM '/tmp/good_payments.csv' CSV HEADER;
   ```

6. **Verify Data Integrity** (15 minutes)
   ```sql
   -- Run integrity checks
   SELECT COUNT(*) FROM payments;
   SELECT SUM(amount_paise) FROM payments WHERE status = 'captured';
   
   -- Compare with Razorpay dashboard
   -- Verify recent transactions
   ```

7. **Resume Operations** (10 minutes)
   ```bash
   # Scale services back up
   kubectl scale deployment payments-service --replicas=3 -n extrahand-payment
   kubectl scale deployment webhook-service --replicas=2 -n extrahand-payment
   ```

**Estimated Total Time: 100 minutes**

---

## Post-Incident Procedures

### 1. Immediate Post-Recovery (Within 1 hour)

- [ ] Verify all services are healthy
- [ ] Check monitoring dashboards (Grafana)
- [ ] Review error logs (Sentry)
- [ ] Test critical user journeys
- [ ] Notify stakeholders of resolution

### 2. Short-term Actions (Within 24 hours)

- [ ] Document timeline of events
- [ ] Collect all relevant logs
- [ ] Create incident report
- [ ] Notify customers if needed
- [ ] Review and update runbook

### 3. Root Cause Analysis (Within 1 week)

- [ ] Conduct postmortem meeting
- [ ] Identify root cause
- [ ] Determine preventive measures
- [ ] Create action items
- [ ] Update disaster recovery procedures

### 4. Long-term Improvements

- [ ] Implement preventive controls
- [ ] Update monitoring and alerting
- [ ] Improve automation
- [ ] Conduct DR drills
- [ ] Update documentation

---

## Testing & Drills

### Quarterly DR Drill Checklist

- [ ] Test database restore from backup
- [ ] Verify failover to secondary region
- [ ] Test service deployment from scratch
- [ ] Validate backup integrity
- [ ] Review and update contact information
- [ ] Update runbook based on findings
- [ ] Document lessons learned

### Monthly Backup Verification

```bash
#!/bin/bash
# Monthly backup verification script

# Download latest backup
LATEST_BACKUP=$(gsutil ls gs://extrahand-backups/postgres/daily/ | tail -1)
gsutil cp $LATEST_BACKUP /tmp/test_backup.dump

# Restore to test database
createdb test_restore
pg_restore --dbname=test_restore /tmp/test_backup.dump

# Verify data
psql test_restore -c "SELECT COUNT(*) FROM payments;"

# Cleanup
dropdb test_restore
rm /tmp/test_backup.dump
```

---

## Communication Templates

### Incident Notification

```
INCIDENT ALERT

Severity: [P1/P2/P3]
Status: [Investigating/Identified/Monitoring/Resolved]
Impact: [Description of customer impact]
Started: [Timestamp]
ETA: [Expected resolution time]

We are currently experiencing [issue description]. 
Our team is working on resolving this issue.

Updates will be provided every 30 minutes.
```

### Resolution Notification

```
INCIDENT RESOLVED

The issue affecting [service] has been resolved.

Root Cause: [Brief description]
Resolution: [What was done]
Downtime: [Duration]

We apologize for any inconvenience. A detailed postmortem 
will be published within 48 hours.
```

---

## Key Contacts & Resources

### Cloud Resources
- GCP Project: `extrahand-production`
- Backup Bucket: `gs://extrahand-backups`
- Monitoring: `https://grafana.extrahand.com`

### Documentation
- Architecture: `/docs/architecture.md`
- Deployment: `/deployment/DEPLOYMENT_GUIDE.md`
- Backups: `/deployment/BACKUP_STRATEGY.md`

### Tools
- Kubernetes: `kubectl`
- Database: `psql`, `pg_restore`
- Cloud: `gcloud`, `gsutil`
- Monitoring: Grafana, Sentry

---

## Appendix: Quick Reference Commands

### Check Service Health
```bash
# All services
kubectl get pods -n extrahand-payment

# Specific service
curl https://api.extrahand.com/api/payments/health
```

### Database Access
```bash
# Production (read-only)
psql $DATABASE_URL_READONLY

# Connect via Cloud SQL Proxy
cloud_sql_proxy -instances=PROJECT:REGION:INSTANCE=tcp:5432
```

### View Logs
```bash
# Kubernetes
kubectl logs -f deployment/payments-service -n extrahand-payment

# Cloud Run
gcloud logging read "resource.type=cloud_run_revision" --limit 100
```

### Backup Commands
```bash
# List backups
gsutil ls gs://extrahand-backups/postgres/daily/

# Download backup
gsutil cp gs://extrahand-backups/postgres/daily/BACKUP.dump /tmp/

# Create manual backup
./deployment/scripts/automated-backup.sh
```

---

**Remember: Stay calm, follow the steps, and communicate clearly with the team.**
