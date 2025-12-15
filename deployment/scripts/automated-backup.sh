#!/bin/bash

# Automated Backup Script for ExtraHand Payment Portal
# This script backs up PostgreSQL, Redis, and application configuration

set -e

# Configuration
PROJECT_ID="${GOOGLE_CLOUD_PROJECT:-your-project-id}"
BACKUP_BUCKET="gs://extrahand-backups"
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_LOG="/var/log/backups/backup_${DATE}.log"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Logging function
log() {
    echo -e "${GREEN}[$(date '+%Y-%m-%d %H:%M:%S')]${NC} $1" | tee -a "$BACKUP_LOG"
}

error() {
    echo -e "${RED}[$(date '+%Y-%m-%d %H:%M:%S')] ERROR:${NC} $1" | tee -a "$BACKUP_LOG"
}

warn() {
    echo -e "${YELLOW}[$(date '+%Y-%m-%d %H:%M:%S')] WARNING:${NC} $1" | tee -a "$BACKUP_LOG"
}

# Create backup directory
mkdir -p /tmp/backups

log "Starting backup process..."

# 1. PostgreSQL Database Backup
backup_postgres() {
    log "Backing up PostgreSQL database..."
    
    local BACKUP_FILE="/tmp/backups/postgres_${DATE}.dump"
    
    # Create compressed backup
    if pg_dump "${DATABASE_URL}" \
        --format=custom \
        --compress=9 \
        --file="${BACKUP_FILE}" \
        --verbose; then
        
        log "PostgreSQL backup created: ${BACKUP_FILE}"
        
        # Verify backup integrity
        if pg_restore --list "${BACKUP_FILE}" > /dev/null 2>&1; then
            log "Backup verification successful"
            
            # Upload to GCS
            if gsutil cp "${BACKUP_FILE}" "${BACKUP_BUCKET}/postgres/daily/"; then
                log "PostgreSQL backup uploaded to GCS"
                
                # Encrypt sensitive backup
                gpg --encrypt --recipient backup@extrahand.com "${BACKUP_FILE}"
                gsutil cp "${BACKUP_FILE}.gpg" "${BACKUP_BUCKET}/postgres/encrypted/"
                
                return 0
            else
                error "Failed to upload PostgreSQL backup to GCS"
                return 1
            fi
        else
            error "Backup verification failed"
            return 1
        fi
    else
        error "PostgreSQL backup failed"
        return 1
    fi
}

# 2. Redis Backup
backup_redis() {
    log "Backing up Redis..."
    
    local REDIS_HOST="${REDIS_HOST:-localhost}"
    local REDIS_PORT="${REDIS_PORT:-6379}"
    local BACKUP_FILE="/tmp/backups/redis_${DATE}.rdb"
    
    # Trigger SAVE
    if redis-cli -h "${REDIS_HOST}" -p "${REDIS_PORT}" SAVE; then
        log "Redis SAVE command executed"
        
        # For Cloud Memorystore, use export
        if gcloud redis instances export extrahand-redis \
            --destination="${BACKUP_BUCKET}/redis/${DATE}/redis-export.rdb" \
            --region=us-central1 \
            --async; then
            log "Redis backup initiated on Cloud Memorystore"
            return 0
        else
            warn "Cloud Memorystore export failed, attempting local backup"
            
            # Fallback to local dump.rdb
            if [ -f /var/lib/redis/dump.rdb ]; then
                cp /var/lib/redis/dump.rdb "${BACKUP_FILE}"
                gsutil cp "${BACKUP_FILE}" "${BACKUP_BUCKET}/redis/"
                log "Local Redis backup uploaded"
                return 0
            else
                error "Redis backup failed"
                return 1
            fi
        fi
    else
        error "Redis SAVE command failed"
        return 1
    fi
}

# 3. Kubernetes Configuration Backup
backup_k8s_config() {
    log "Backing up Kubernetes configuration..."
    
    local K8S_BACKUP_DIR="/tmp/backups/k8s_${DATE}"
    mkdir -p "${K8S_BACKUP_DIR}"
    
    # Backup all resources
    kubectl get all --all-namespaces -o yaml > "${K8S_BACKUP_DIR}/all-resources.yaml"
    kubectl get configmap --all-namespaces -o yaml > "${K8S_BACKUP_DIR}/configmaps.yaml"
    kubectl get secret --all-namespaces -o yaml > "${K8S_BACKUP_DIR}/secrets.yaml"
    kubectl get pv,pvc --all-namespaces -o yaml > "${K8S_BACKUP_DIR}/volumes.yaml"
    
    # Create tarball
    tar -czf "/tmp/backups/k8s_${DATE}.tar.gz" -C /tmp/backups "k8s_${DATE}"
    
    # Upload to GCS
    if gsutil cp "/tmp/backups/k8s_${DATE}.tar.gz" "${BACKUP_BUCKET}/k8s/"; then
        log "Kubernetes configuration backed up"
        return 0
    else
        error "Kubernetes backup upload failed"
        return 1
    fi
}

# 4. Application Files Backup (Generated Reports, Uploads)
backup_app_files() {
    log "Backing up application files..."
    
    # Backup generated reports
    if [ -d "/var/lib/reports" ]; then
        tar -czf "/tmp/backups/reports_${DATE}.tar.gz" /var/lib/reports
        gsutil cp "/tmp/backups/reports_${DATE}.tar.gz" "${BACKUP_BUCKET}/app-files/reports/"
        log "Reports backed up"
    fi
    
    # Backup uploads
    if [ -d "/var/lib/uploads" ]; then
        tar -czf "/tmp/backups/uploads_${DATE}.tar.gz" /var/lib/uploads
        gsutil cp "/tmp/backups/uploads_${DATE}.tar.gz" "${BACKUP_BUCKET}/app-files/uploads/"
        log "Uploads backed up"
    fi
    
    return 0
}

# 5. Create Backup Manifest
create_manifest() {
    log "Creating backup manifest..."
    
    local MANIFEST_FILE="/tmp/backups/manifest_${DATE}.json"
    
    cat > "${MANIFEST_FILE}" <<EOF
{
  "backup_date": "${DATE}",
  "backup_type": "automated",
  "components": {
    "postgres": {
      "size": "$(stat -f%z /tmp/backups/postgres_${DATE}.dump 2>/dev/null || echo 0)",
      "location": "${BACKUP_BUCKET}/postgres/daily/postgres_${DATE}.dump"
    },
    "redis": {
      "location": "${BACKUP_BUCKET}/redis/${DATE}/redis-export.rdb"
    },
    "k8s": {
      "location": "${BACKUP_BUCKET}/k8s/k8s_${DATE}.tar.gz"
    }
  },
  "metadata": {
    "server": "$(hostname)",
    "user": "$(whoami)",
    "git_commit": "${GIT_COMMIT:-unknown}",
    "environment": "${NODE_ENV:-production}"
  }
}
EOF
    
    gsutil cp "${MANIFEST_FILE}" "${BACKUP_BUCKET}/manifests/"
    log "Backup manifest created"
}

# 6. Cleanup Old Backups
cleanup_old_backups() {
    log "Cleaning up old backups..."
    
    # Keep last 30 daily backups
    gsutil ls "${BACKUP_BUCKET}/postgres/daily/" | tail -n +31 | xargs -r gsutil rm
    
    # Keep last 12 weekly backups
    gsutil ls "${BACKUP_BUCKET}/postgres/weekly/" | tail -n +13 | xargs -r gsutil rm
    
    # Keep last 12 monthly backups
    gsutil ls "${BACKUP_BUCKET}/postgres/monthly/" | tail -n +13 | xargs -r gsutil rm
    
    # Local cleanup
    find /tmp/backups -name "*.dump" -mtime +7 -delete
    find /tmp/backups -name "*.rdb" -mtime +7 -delete
    find /tmp/backups -name "*.tar.gz" -mtime +7 -delete
    
    log "Cleanup completed"
}

# 7. Verify Backups
verify_backups() {
    log "Verifying backups..."
    
    local ERRORS=0
    
    # Check if files exist in GCS
    if ! gsutil ls "${BACKUP_BUCKET}/postgres/daily/postgres_${DATE}.dump" > /dev/null 2>&1; then
        error "PostgreSQL backup not found in GCS"
        ERRORS=$((ERRORS + 1))
    fi
    
    if ! gsutil ls "${BACKUP_BUCKET}/k8s/k8s_${DATE}.tar.gz" > /dev/null 2>&1; then
        error "Kubernetes backup not found in GCS"
        ERRORS=$((ERRORS + 1))
    fi
    
    if [ $ERRORS -eq 0 ]; then
        log "All backups verified successfully"
        return 0
    else
        error "Backup verification found ${ERRORS} errors"
        return 1
    fi
}

# 8. Send Notification
send_notification() {
    local STATUS=$1
    local MESSAGE=$2
    
    # Send to Slack
    if [ -n "${SLACK_WEBHOOK}" ]; then
        curl -X POST "${SLACK_WEBHOOK}" \
            -H 'Content-Type: application/json' \
            -d "{\"text\": \"Backup ${STATUS}: ${MESSAGE}\"}"
    fi
    
    # Send email
    if [ -n "${NOTIFICATION_EMAIL}" ]; then
        echo "${MESSAGE}" | mail -s "Backup ${STATUS}" "${NOTIFICATION_EMAIL}"
    fi
}

# Main execution
main() {
    local OVERALL_STATUS=0
    
    log "=== ExtraHand Payment Portal Backup ===" 
    log "Date: ${DATE}"
    
    # Execute backups
    backup_postgres || OVERALL_STATUS=1
    backup_redis || OVERALL_STATUS=1
    backup_k8s_config || OVERALL_STATUS=1
    backup_app_files || OVERALL_STATUS=1
    
    # Create manifest
    create_manifest
    
    # Verify
    verify_backups || OVERALL_STATUS=1
    
    # Cleanup
    cleanup_old_backups
    
    # Report status
    if [ $OVERALL_STATUS -eq 0 ]; then
        log "✅ Backup completed successfully"
        send_notification "SUCCESS" "All backups completed successfully at ${DATE}"
    else
        error "❌ Backup completed with errors"
        send_notification "FAILED" "Backup completed with errors at ${DATE}. Check logs: ${BACKUP_LOG}"
    fi
    
    # Upload logs
    gsutil cp "${BACKUP_LOG}" "${BACKUP_BUCKET}/logs/"
    
    log "Backup process finished"
    
    exit $OVERALL_STATUS
}

# Run main function
main "$@"
