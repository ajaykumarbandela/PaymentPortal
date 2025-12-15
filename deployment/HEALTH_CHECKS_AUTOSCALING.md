# Health Checks & Autoscaling Configuration Guide

This guide covers comprehensive health check implementation and autoscaling configuration for all services.

## Health Check Endpoints

### 1. Basic Health Check Implementation

All services already have `/health` endpoints. Let's enhance them with detailed checks:

**File: `Adminportal/services/shared/src/middleware/health-check.ts`**

```typescript
import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import Redis from 'ioredis';
import { logger } from '../utils/logger';

interface HealthStatus {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  service: string;
  version: string;
  uptime: number;
  checks: {
    database?: HealthCheckResult;
    redis?: HealthCheckResult;
    memory?: HealthCheckResult;
    disk?: HealthCheckResult;
  };
}

interface HealthCheckResult {
  status: 'pass' | 'fail';
  message?: string;
  responseTime?: number;
}

export class HealthCheckService {
  private prisma: PrismaClient;
  private redis: Redis;
  private serviceName: string;
  private version: string;

  constructor(
    prisma: PrismaClient,
    redis: Redis,
    serviceName: string,
    version: string = '1.0.0'
  ) {
    this.prisma = prisma;
    this.redis = redis;
    this.serviceName = serviceName;
    this.version = version;
  }

  /**
   * Basic liveness probe - is the service running?
   */
  async liveness(req: Request, res: Response): Promise<void> {
    res.status(200).json({
      status: 'healthy',
      service: this.serviceName,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Readiness probe - is the service ready to accept traffic?
   */
  async readiness(req: Request, res: Response): Promise<void> {
    const checks: HealthStatus['checks'] = {};
    let overallStatus: 'healthy' | 'degraded' | 'unhealthy' = 'healthy';

    // Check database
    try {
      const dbStart = Date.now();
      await this.prisma.$queryRaw`SELECT 1`;
      const dbDuration = Date.now() - dbStart;
      
      checks.database = {
        status: 'pass',
        responseTime: dbDuration,
      };
      
      if (dbDuration > 1000) {
        overallStatus = 'degraded';
      }
    } catch (error) {
      logger.error('Database health check failed', error);
      checks.database = {
        status: 'fail',
        message: 'Database connection failed',
      };
      overallStatus = 'unhealthy';
    }

    // Check Redis
    try {
      const redisStart = Date.now();
      await this.redis.ping();
      const redisDuration = Date.now() - redisStart;
      
      checks.redis = {
        status: 'pass',
        responseTime: redisDuration,
      };
      
      if (redisDuration > 500) {
        overallStatus = 'degraded';
      }
    } catch (error) {
      logger.error('Redis health check failed', error);
      checks.redis = {
        status: 'fail',
        message: 'Redis connection failed',
      };
      // Redis failure is degraded, not unhealthy (service can run without cache)
      if (overallStatus === 'healthy') {
        overallStatus = 'degraded';
      }
    }

    // Check memory usage
    const memUsage = process.memoryUsage();
    const memUsageMB = memUsage.heapUsed / 1024 / 1024;
    const memLimitMB = (memUsage.heapTotal / 1024 / 1024) * 0.9; // 90% threshold
    
    checks.memory = {
      status: memUsageMB < memLimitMB ? 'pass' : 'fail',
      message: `${memUsageMB.toFixed(2)}MB / ${memLimitMB.toFixed(2)}MB`,
    };

    if (memUsageMB > memLimitMB) {
      overallStatus = 'degraded';
    }

    const healthStatus: HealthStatus = {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      service: this.serviceName,
      version: this.version,
      uptime: process.uptime(),
      checks,
    };

    const statusCode = overallStatus === 'healthy' ? 200 : 
                      overallStatus === 'degraded' ? 200 : 503;

    res.status(statusCode).json(healthStatus);
  }

  /**
   * Startup probe - has the service completed initialization?
   */
  async startup(req: Request, res: Response): Promise<void> {
    // Check if critical resources are initialized
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      res.status(200).json({
        status: 'ready',
        service: this.serviceName,
      });
    } catch (error) {
      res.status(503).json({
        status: 'starting',
        service: this.serviceName,
      });
    }
  }

  /**
   * Detailed health endpoint for monitoring
   */
  async detailed(req: Request, res: Response): Promise<void> {
    const checks: any = {};

    // Database details
    try {
      const result: any = await this.prisma.$queryRaw`
        SELECT 
          COUNT(*) as connection_count,
          (SELECT setting::int FROM pg_settings WHERE name = 'max_connections') as max_connections
        FROM pg_stat_activity
        WHERE datname = current_database()
      `;
      
      checks.database = {
        status: 'pass',
        connections: result[0].connection_count,
        maxConnections: result[0].max_connections,
      };
    } catch (error) {
      checks.database = { status: 'fail', error: String(error) };
    }

    // Redis details
    try {
      const info = await this.redis.info('memory');
      const usedMemory = info.match(/used_memory:(\d+)/)?.[1];
      const maxMemory = info.match(/maxmemory:(\d+)/)?.[1];
      
      checks.redis = {
        status: 'pass',
        usedMemory: usedMemory ? parseInt(usedMemory) : 0,
        maxMemory: maxMemory ? parseInt(maxMemory) : 0,
      };
    } catch (error) {
      checks.redis = { status: 'fail', error: String(error) };
    }

    // System metrics
    checks.system = {
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      cpu: process.cpuUsage(),
      nodeVersion: process.version,
      platform: process.platform,
    };

    res.status(200).json(checks);
  }
}

export function createHealthCheckRoutes(
  prisma: PrismaClient,
  redis: Redis,
  serviceName: string
) {
  const healthCheck = new HealthCheckService(prisma, redis, serviceName);
  
  return {
    liveness: healthCheck.liveness.bind(healthCheck),
    readiness: healthCheck.readiness.bind(healthCheck),
    startup: healthCheck.startup.bind(healthCheck),
    detailed: healthCheck.detailed.bind(healthCheck),
  };
}
```

### 2. Update Service Health Endpoints

Update each service's `server.ts`:

```typescript
import { createHealthCheckRoutes } from '@extrahand/shared';
import prisma from './db/prisma';
import redis from './cache/redis';

const healthChecks = createHealthCheckRoutes(prisma, redis, 'payments-service');

// Health check endpoints
app.get('/health', healthChecks.liveness);
app.get('/health/ready', healthChecks.readiness);
app.get('/health/startup', healthChecks.startup);
app.get('/health/details', healthChecks.detailed);
```

## Kubernetes Health Check Configuration

### 1. Enhanced Deployment with All Probe Types

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: payments-service
spec:
  template:
    spec:
      containers:
      - name: payments-service
        image: gcr.io/PROJECT_ID/payments-service:latest
        
        # Startup probe - for slow-starting containers
        startupProbe:
          httpGet:
            path: /health/startup
            port: 5002
          initialDelaySeconds: 0
          periodSeconds: 10
          timeoutSeconds: 3
          successThreshold: 1
          failureThreshold: 30  # 5 minutes to start (30 * 10s)
        
        # Liveness probe - restart if unhealthy
        livenessProbe:
          httpGet:
            path: /health
            port: 5002
          initialDelaySeconds: 30
          periodSeconds: 10
          timeoutSeconds: 5
          successThreshold: 1
          failureThreshold: 3
        
        # Readiness probe - remove from load balancer if not ready
        readinessProbe:
          httpGet:
            path: /health/ready
            port: 5002
          initialDelaySeconds: 10
          periodSeconds: 5
          timeoutSeconds: 3
          successThreshold: 1
          failureThreshold: 2
```

### 2. TCP vs HTTP Probes

For services that don't need complex health checks:

```yaml
# TCP probe (simpler, faster)
livenessProbe:
  tcpSocket:
    port: 5002
  initialDelaySeconds: 30
  periodSeconds: 10

# Exec probe (custom scripts)
livenessProbe:
  exec:
    command:
    - /bin/sh
    - -c
    - "curl -f http://localhost:5002/health || exit 1"
  initialDelaySeconds: 30
  periodSeconds: 10
```

## Autoscaling Configuration

### 1. Horizontal Pod Autoscaler (HPA) - CPU & Memory

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: payments-service-hpa
  namespace: extrahand-payment
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: payments-service
  
  minReplicas: 2
  maxReplicas: 20
  
  metrics:
  # CPU-based scaling
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 70
  
  # Memory-based scaling
  - type: Resource
    resource:
      name: memory
      target:
        type: Utilization
        averageUtilization: 80
  
  behavior:
    scaleDown:
      stabilizationWindowSeconds: 300  # Wait 5 min before scaling down
      policies:
      - type: Percent
        value: 50     # Scale down max 50% of pods at once
        periodSeconds: 60
      - type: Pods
        value: 2      # Or max 2 pods at once
        periodSeconds: 60
      selectPolicy: Min  # Use the most conservative policy
    
    scaleUp:
      stabilizationWindowSeconds: 0   # Scale up immediately
      policies:
      - type: Percent
        value: 100    # Can double pods
        periodSeconds: 30
      - type: Pods
        value: 4      # Or add max 4 pods at once
        periodSeconds: 30
      selectPolicy: Max  # Use the most aggressive policy
```

### 2. Custom Metrics-based Autoscaling

Scale based on custom application metrics:

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: payments-service-custom-hpa
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: payments-service
  
  minReplicas: 3
  maxReplicas: 20
  
  metrics:
  # Request per second
  - type: Pods
    pods:
      metric:
        name: http_requests_per_second
      target:
        type: AverageValue
        averageValue: "100"  # Scale when > 100 RPS per pod
  
  # Queue length (for background jobs)
  - type: Object
    object:
      metric:
        name: payment_queue_length
      describedObject:
        apiVersion: v1
        kind: Service
        name: payments-service
      target:
        type: Value
        value: "30"  # Scale when queue > 30 items
  
  # Payment success rate (custom metric)
  - type: Pods
    pods:
      metric:
        name: payment_success_rate
      target:
        type: AverageValue
        averageValue: "95"  # Maintain 95% success rate
```

### 3. Vertical Pod Autoscaler (VPA)

Automatically adjust CPU/memory requests:

```yaml
apiVersion: autoscaling.k8s.io/v1
kind: VerticalPodAutoscaler
metadata:
  name: payments-service-vpa
spec:
  targetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: payments-service
  
  updatePolicy:
    updateMode: "Auto"  # Auto, Initial, Recreate, or Off
  
  resourcePolicy:
    containerPolicies:
    - containerName: payments-service
      minAllowed:
        cpu: 100m
        memory: 128Mi
      maxAllowed:
        cpu: 2000m
        memory: 2Gi
      controlledResources:
      - cpu
      - memory
```

### 4. Cluster Autoscaler

Automatically add/remove nodes:

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: cluster-autoscaler-config
  namespace: kube-system
data:
  cluster-autoscaler.yaml: |
    ---
    apiVersion: apps/v1
    kind: Deployment
    metadata:
      name: cluster-autoscaler
      namespace: kube-system
    spec:
      template:
        spec:
          containers:
          - image: k8s.gcr.io/autoscaling/cluster-autoscaler:v1.27.0
            name: cluster-autoscaler
            command:
            - ./cluster-autoscaler
            - --v=4
            - --stderrthreshold=info
            - --cloud-provider=gce
            - --nodes=2:20:default-pool  # min:max:node-pool-name
            - --scale-down-enabled=true
            - --scale-down-delay-after-add=10m
            - --scale-down-unneeded-time=10m
```

## Cloud Run Autoscaling

For Cloud Run deployments:

```bash
gcloud run services update payments-service \
  --region=us-central1 \
  --min-instances=2 \
  --max-instances=20 \
  --concurrency=100 \
  --cpu=2 \
  --memory=1Gi \
  --timeout=300 \
  --cpu-throttling \
  --cpu-boost
```

## Load Balancer Health Checks

### 1. Google Cloud Load Balancer

```bash
gcloud compute health-checks create http payments-health-check \
  --port=5002 \
  --request-path=/health/ready \
  --check-interval=10s \
  --timeout=5s \
  --unhealthy-threshold=3 \
  --healthy-threshold=2
```

### 2. Nginx Ingress Controller

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: payments-ingress
  annotations:
    nginx.ingress.kubernetes.io/health-check-path: "/health/ready"
    nginx.ingress.kubernetes.io/health-check-interval: "10s"
    nginx.ingress.kubernetes.io/health-check-timeout: "5s"
spec:
  rules:
  - host: api.extrahand.com
    http:
      paths:
      - path: /payments
        pathType: Prefix
        backend:
          service:
            name: payments-service
            port:
              number: 5002
```

## Monitoring & Alerting

### 1. Prometheus Alerts for Health

```yaml
groups:
- name: health_checks
  rules:
  - alert: ServiceUnhealthy
    expr: up{job=~".*-service"} == 0
    for: 1m
    labels:
      severity: critical
    annotations:
      summary: "Service {{ $labels.job }} is down"
      
  - alert: ServiceDegraded
    expr: health_check_status{status="degraded"} == 1
    for: 5m
    labels:
      severity: warning
    annotations:
      summary: "Service {{ $labels.service }} is degraded"
  
  - alert: HighMemoryUsage
    expr: container_memory_usage_bytes / container_spec_memory_limit_bytes > 0.9
    for: 5m
    labels:
      severity: warning
    annotations:
      summary: "High memory usage on {{ $labels.pod }}"
```

### 2. Grafana Dashboard for Autoscaling

Create dashboard panels for:
- Current replica count
- CPU/Memory utilization
- Scaling events timeline
- Request rate vs replica count
- Health check success rate

## Best Practices

### Health Checks

1. **Separate concerns** - Use different endpoints for liveness, readiness, startup
2. **Fast responses** - Health checks should complete in < 1 second
3. **Meaningful checks** - Verify critical dependencies
4. **Graceful degradation** - Distinguish between critical and non-critical failures
5. **Avoid cascading failures** - Don't check dependent services in liveness probes

### Autoscaling

1. **Set realistic thresholds** - 70% CPU is good starting point
2. **Use stabilization windows** - Prevent flapping
3. **Test under load** - Verify autoscaling works as expected
4. **Monitor costs** - Autoscaling can increase cloud costs
5. **Set resource limits** - Prevent runaway scaling
6. **Use multiple metrics** - Don't rely on CPU alone
7. **Scale proactively** - Use predictive scaling for known patterns

### Performance Tuning

1. **Optimize startup time** - Faster startups = better autoscaling
2. **Implement graceful shutdown** - Drain connections before termination
3. **Use readiness gates** - Ensure new pods are truly ready
4. **Monitor scaling lag** - Time from need to scaled
5. **Right-size requests** - Accurate resource requests improve scheduling

## Troubleshooting

### Pods Not Scaling

**Check:**
```bash
kubectl describe hpa payments-service-hpa
kubectl get hpa
kubectl top pods
kubectl get --raw /apis/metrics.k8s.io/v1beta1/nodes
```

**Common issues:**
- Metrics server not installed
- Resource requests not set
- HPA misconfigured

### Health Checks Failing

**Debug:**
```bash
kubectl logs -f pod-name
kubectl exec -it pod-name -- curl localhost:5002/health/details
kubectl describe pod pod-name
```

**Common issues:**
- Database connection issues
- Slow application startup
- Probe timeout too short
- Wrong health check path

### Frequent Restarts

**Check:**
```bash
kubectl get events --sort-by='.lastTimestamp'
kubectl logs pod-name --previous
```

**Common issues:**
- OOMKilled (memory limit too low)
- CrashLoopBackOff (application error)
- Liveness probe too aggressive
- Resource starvation

## Testing

### Load Testing Script

```bash
#!/bin/bash
# Load test with gradual increase
for i in {1..10}; do
  echo "Load level: $i"
  ab -n 1000 -c $((i * 10)) http://api.extrahand.com/api/payments/
  sleep 30
  kubectl get hpa
  kubectl top pods
done
```

### Chaos Testing

Use tools like:
- **Chaos Mesh** - Kubernetes chaos engineering
- **Litmus** - Cloud-native chaos engineering
- **Gremlin** - Failure injection platform

Example chaos test:
```yaml
apiVersion: chaos-mesh.org/v1alpha1
kind: PodChaos
metadata:
  name: pod-failure-test
spec:
  action: pod-kill
  mode: one
  selector:
    namespaces:
      - extrahand-payment
    labelSelectors:
      app: payments-service
  scheduler:
    cron: '@every 1h'
```

## Summary

Implement comprehensive health checks and autoscaling to ensure:
- ✅ High availability (99.9%+ uptime)
- ✅ Automatic recovery from failures
- ✅ Cost-effective resource usage
- ✅ Optimal performance under load
- ✅ Graceful handling of traffic spikes
