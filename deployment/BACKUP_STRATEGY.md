# Backup & Disaster Recovery Strategy

## Overview

Comprehensive backup strategy for the ExtraHand Payment Admin Portal ensuring data integrity, business continuity, and rapid recovery.

## 🎯 Recovery Objectives

- **RTO (Recovery Time Objective)**: 1 hour
- **RPO (Recovery Point Objective)**: 5 minutes
- **Data Retention**: 30 days (incremental), 1 year (full backups)

## Database Backups (Neon PostgreSQL)

### Automated Backups

Neon provides automated continuous backups with point-in-time recovery.

#### Configuration
```sql
-- Enable Point-in-Time Recovery
-- Neon automatically maintains WAL archives and base backups
-- Retention: 7 days for branch history
```

#### Manual Backup Schedule
```bash
#!/bin/bash
# daily-backup.sh

DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/backups/postgres"
DATABASE_URL="${DATABASE_URL}"

# Create backup
pg_dump "$DATABASE_URL" \
  --format=custom \
  --compress=9 \
  --file="$BACKUP_DIR/extrahand_$DATE.dump"

# Upload to Google Cloud Storage
gsutil cp "$BACKUP_DIR/extrahand_$DATE.dump" \
  gs://extrahand-backups/postgres/daily/

# Keep only last 30 days locally
find "$BACKUP_DIR" -name "*.dump" -mtime +30 -delete

echo "Backup completed: extrahand_$DATE.dump"
```

### Cron Schedule
```bash
# Run daily at 2 AM UTC
0 2 * * * /scripts/daily-backup.sh

# Weekly full backup (Sundays at 3 AM)
0 3 * * 0 /scripts/weekly-backup.sh

# Monthly archive (1st of month at 4 AM)
0 4 1 * * /scripts/monthly-backup.sh
```

### Kubernetes CronJob for Backups
```yaml
apiVersion: batch/v1
kind: CronJob
metadata:
  name: postgres-backup
  namespace: production
spec:
  schedule: "0 2 * * *"  # Daily at 2 AM
  successfulJobsHistoryLimit: 7
  failedJobsHistoryLimit: 3
  jobTemplate:
    spec:
      template:
        spec:
          containers:
          - name: backup
            image: postgres:16-alpine
            command:
            - /bin/sh
            - -c
            - |
              DATE=$(date +%Y%m%d_%H%M%S)
              pg_dump $DATABASE_URL \
                --format=custom \
                --compress=9 \
                --file=/tmp/backup_$DATE.dump
              
              # Upload to GCS
              gcloud storage cp /tmp/backup_$DATE.dump \
                gs://extrahand-backups/postgres/daily/
              
              # Verify backup
              pg_restore --list /tmp/backup_$DATE.dump > /dev/null
              
              echo "Backup completed successfully"
            env:
            - name: DATABASE_URL
              valueFrom:
                secretKeyRef:
                  name: app-secrets
                  key: DATABASE_URL
            volumeMounts:
            - name: backup-volume
              mountPath: /tmp
          volumes:
          - name: backup-volume
            emptyDir: {}
          restartPolicy: OnFailure
```

### Point-in-Time Recovery (PITR)
```bash
# Restore to specific timestamp
neonctl branches create \
  --project-id <project-id> \
  --name recovery-$(date +%Y%m%d) \
  --timestamp "2024-01-15T10:30:00Z"

# Connect to recovery branch
psql "postgresql://user:pass@recovery-branch.neon.tech/extrahand_admin"
```

## Redis Backups

### RDB Snapshots (Cloud Memorystore)

Google Cloud Memorystore automatically creates backups.

#### Configuration
```bash
# Update persistence settings
gcloud redis instances update extrahand-redis \
  --persistence-mode=rdb \
  --rdb-snapshot-period=12h \
  --rdb-snapshot-start-time="2024-01-01T02:00:00Z" \
  --region=us-central1
```

#### Manual Export
```bash
# Export Redis instance
gcloud redis instances export \
  extrahand-redis \
  --destination=gs://extrahand-backups/redis/$(date +%Y%m%d)/redis-export.rdb \
  --region=us-central1
```

### AOF (Append-Only File) for Self-Hosted Redis
```conf
# redis.conf
appendonly yes
appendfilename "appendonly.aof"
appendfsync everysec
auto-aof-rewrite-percentage 100
auto-aof-rewrite-min-size 64mb
```

### Backup Script for Self-Hosted
```bash
#!/bin/bash
# redis-backup.sh

DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/backups/redis"

# Save current state
redis-cli SAVE

# Copy RDB file
cp /var/lib/redis/dump.rdb "$BACKUP_DIR/dump_$DATE.rdb"

# Copy AOF file
cp /var/lib/redis/appendonly.aof "$BACKUP_DIR/appendonly_$DATE.aof"

# Upload to GCS
gsutil cp "$BACKUP_DIR/dump_$DATE.rdb" \
  gs://extrahand-backups/redis/

# Cleanup old backups
find "$BACKUP_DIR" -name "*.rdb" -mtime +7 -delete
```

## Application State Backups

### Kubernetes Resources
```bash
#!/bin/bash
# k8s-backup.sh

DATE=$(date +%Y%m%d)
BACKUP_DIR="/backups/k8s"

# Backup all resources
kubectl get all --all-namespaces -o yaml > "$BACKUP_DIR/all-resources_$DATE.yaml"

# Backup ConfigMaps
kubectl get configmap --all-namespaces -o yaml > "$BACKUP_DIR/configmaps_$DATE.yaml"

# Backup Secrets (encrypted)
kubectl get secrets --all-namespaces -o yaml | \
  gpg --encrypt --recipient admin@extrahand.com > "$BACKUP_DIR/secrets_$DATE.yaml.gpg"

# Backup PersistentVolumes
kubectl get pv,pvc --all-namespaces -o yaml > "$BACKUP_DIR/volumes_$DATE.yaml"

# Upload to GCS
gsutil -m cp -r "$BACKUP_DIR/*_$DATE.*" \
  gs://extrahand-backups/kubernetes/
```

### Automated K8s Backup with Velero
```bash
# Install Velero
velero install \
  --provider gcp \
  --plugins velero/velero-plugin-for-gcp:v1.8.0 \
  --bucket extrahand-velero-backups \
  --secret-file ./credentials-velero

# Create backup schedule
velero schedule create daily-backup \
  --schedule="0 2 * * *" \
  --include-namespaces production,staging \
  --ttl 720h0m0s

# Manual backup
velero backup create manual-backup-$(date +%Y%m%d) \
  --include-namespaces production
```

## File Storage Backups

### Report Files & Generated Content
```bash
#!/bin/bash
# Storage backup script

DATE=$(date +%Y%m%d)

# Sync report storage
gsutil -m rsync -r -d \
  gs://extrahand-reports/ \
  gs://extrahand-backups/reports/$DATE/

# Verify sync
gsutil du -sh gs://extrahand-backups/reports/$DATE/
```

## Backup Verification

### Automated Restore Testing
```bash
#!/bin/bash
# verify-backup.sh

# Test database restore
pg_restore --list /path/to/latest/backup.dump > /dev/null
if [ $? -eq 0 ]; then
  echo "✓ Database backup is valid"
else
  echo "✗ Database backup is corrupted"
  exit 1
fi

# Test Redis restore
redis-check-rdb /path/to/dump.rdb
if [ $? -eq 0 ]; then
  echo "✓ Redis backup is valid"
else
  echo "✗ Redis backup is corrupted"
  exit 1
fi
```

### Monthly Restore Drill
```yaml
# monthly-restore-test.yaml
apiVersion: batch/v1
kind: CronJob
metadata:
  name: monthly-restore-test
  namespace: production
spec:
  schedule: "0 4 1 * *"  # 1st of month at 4 AM
  jobTemplate:
    spec:
      template:
        spec:
          containers:
          - name: restore-test
            image: gcr.io/PROJECT_ID/restore-tester:latest
            command:
            - /bin/sh
            - -c
            - |
              # Download latest backup
              LATEST_BACKUP=$(gsutil ls gs://extrahand-backups/postgres/daily/ | tail -1)
              gsutil cp $LATEST_BACKUP /tmp/test.dump
              
              # Create test database
              createdb test_restore
              
              # Restore backup
              pg_restore -d test_restore /tmp/test.dump
              
              # Run validation queries
              psql test_restore -c "SELECT COUNT(*) FROM Payment;"
              psql test_restore -c "SELECT COUNT(*) FROM users;"
              
              # Cleanup
              dropdb test_restore
              
              echo "Restore test completed successfully"
          restartPolicy: Never
```

## Disaster Recovery Procedures

### Database Recovery

#### Full Database Restore
```bash
# 1. Stop all services
kubectl scale deployment --all --replicas=0 -n production

# 2. Download backup
gsutil cp gs://extrahand-backups/postgres/daily/latest.dump /tmp/

# 3. Restore
pg_restore --clean --if-exists \
  --dbname="$DATABASE_URL" \
  /tmp/latest.dump

# 4. Verify data
psql "$DATABASE_URL" -c "SELECT COUNT(*) FROM payment;"

# 5. Restart services
kubectl scale deployment --all --replicas=3 -n production
```

#### Point-in-Time Recovery
```bash
# Using Neon's PITR
neonctl branches create \
  --project-id <project-id> \
  --name disaster-recovery \
  --timestamp "2024-01-15T14:30:00Z"

# Update DATABASE_URL to new branch
kubectl set env deployment --all \
  DATABASE_URL="new-connection-string" \
  -n production
```

### Redis Recovery
```bash
# 1. Stop Redis
kubectl scale statefulset redis --replicas=0 -n production

# 2. Download backup
gsutil cp gs://extrahand-backups/redis/latest/dump.rdb /tmp/

# 3. Import for Cloud Memorystore
gcloud redis instances import \
  extrahand-redis \
  --source-file=gs://extrahand-backups/redis/latest/dump.rdb \
  --region=us-central1

# 4. Restart
kubectl scale statefulset redis --replicas=1 -n production
```

### Complete System Recovery
```bash
#!/bin/bash
# disaster-recovery.sh

echo "Starting disaster recovery..."

# 1. Restore Kubernetes resources
velero restore create --from-backup daily-backup-latest

# 2. Restore database
pg_restore --clean --dbname="$DATABASE_URL" /backup/latest.dump

# 3. Restore Redis
gcloud redis instances import extrahand-redis \
  --source-file=gs://extrahand-backups/redis/latest/dump.rdb \
  --region=us-central1

# 4. Verify services
kubectl wait --for=condition=ready pod --all -n production --timeout=600s

# 5. Run smoke tests
./smoke-tests.sh

echo "Disaster recovery completed"
```

## Monitoring & Alerting

### Backup Monitoring
```yaml
# Prometheus alerts for backups
groups:
  - name: backup_alerts
    rules:
      - alert: BackupFailed
        expr: backup_last_success_timestamp < time() - 86400
        for: 1h
        labels:
          severity: critical
        annotations:
          summary: "Backup has not succeeded in 24 hours"

      - alert: BackupSizeAnomaly
        expr: |
          abs(backup_size_bytes - avg_over_time(backup_size_bytes[7d]))
          / avg_over_time(backup_size_bytes[7d]) > 0.5
        for: 1h
        labels:
          severity: warning
        annotations:
          summary: "Backup size differs significantly from average"
```

### Backup Metrics
```bash
# Push backup metrics to Prometheus
cat <<EOF | curl --data-binary @- http://pushgateway:9091/metrics/job/backup
# TYPE backup_duration_seconds gauge
backup_duration_seconds{type="postgres"} $DURATION

# TYPE backup_size_bytes gauge
backup_size_bytes{type="postgres"} $SIZE

# TYPE backup_last_success_timestamp gauge
backup_last_success_timestamp{type="postgres"} $(date +%s)
EOF
```

## Security

### Encryption
```bash
# Encrypt backups before upload
gpg --encrypt --recipient admin@extrahand.com backup.dump
gsutil cp backup.dump.gpg gs://extrahand-backups/

# Decrypt for restore
gsutil cp gs://extrahand-backups/backup.dump.gpg /tmp/
gpg --decrypt /tmp/backup.dump.gpg > /tmp/backup.dump
```

### Access Control
```bash
# Restrict bucket access
gsutil iam ch \
  serviceAccount:backup-sa@project.iam.gserviceaccount.com:roles/storage.objectCreator \
  gs://extrahand-backups/

gsutil iam ch \
  serviceAccount:restore-sa@project.iam.gserviceaccount.com:roles/storage.objectViewer \
  gs://extrahand-backups/
```

## Backup Checklist

### Daily
- [ ] Automated database backup
- [ ] Redis snapshot
- [ ] Application logs archived
- [ ] Backup verification

### Weekly
- [ ] Full database backup
- [ ] Kubernetes resources backup
- [ ] Security audit logs backup
- [ ] Restore test on staging

### Monthly
- [ ] Archive old backups to cold storage
- [ ] Full disaster recovery drill
- [ ] Backup strategy review
- [ ] Documentation update

### Quarterly
- [ ] Offsite backup verification
- [ ] Recovery time testing
- [ ] Backup retention policy review
- [ ] Team training on recovery procedures

## Storage Costs Optimization

```bash
# Move old backups to Nearline storage (30-90 days)
gsutil -m rewrite -s NEARLINE \
  gs://extrahand-backups/postgres/daily/*

# Move very old backups to Coldline (90+ days)
gsutil -m rewrite -s COLDLINE \
  gs://extrahand-backups/archives/*

# Set lifecycle policy
gsutil lifecycle set - gs://extrahand-backups <<EOF
{
  "lifecycle": {
    "rule": [
      {
        "action": {"type": "SetStorageClass", "storageClass": "NEARLINE"},
        "condition": {"age": 30}
      },
      {
        "action": {"type": "SetStorageClass", "storageClass": "COLDLINE"},
        "condition": {"age": 90}
      },
      {
        "action": {"type": "Delete"},
        "condition": {"age": 365}
      }
    ]
  }
}
EOF
```

## Recovery SLA

| Data Type | RPO | RTO | Retention |
|-----------|-----|-----|-----------|
| Database | 5 min | 1 hour | 30 days |
| Redis | 1 hour | 30 min | 7 days |
| Files | 24 hours | 2 hours | 90 days |
| Kubernetes | 24 hours | 4 hours | 30 days |

## Contact Information

**Backup Team**: backups@extrahand.com
**On-Call**: +1-XXX-XXX-XXXX
**Escalation**: cto@extrahand.com

---

Last Updated: 2024-01-15
Next Review: 2024-04-15
