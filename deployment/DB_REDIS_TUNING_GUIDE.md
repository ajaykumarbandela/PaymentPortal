# Database & Redis Connection Pool Tuning Guide

This guide provides optimized configuration for PostgreSQL and Redis connection pools for production deployment.

## PostgreSQL Connection Pool Configuration

### 1. Prisma Connection Pool Settings

Update the shared Prisma schema with optimal pool settings:

**File: `Adminportal/services/shared/prisma/schema.prisma`**

```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

generator client {
  provider        = "prisma-client-js"
  previewFeatures = ["metrics", "tracing"]
}
```

### 2. Database URL Format with Pool Parameters

```bash
# Development (local)
DATABASE_URL="postgresql://user:password@localhost:5432/extrahand_payment?schema=public&connection_limit=5&pool_timeout=20"

# Production (Neon DB with connection pooling)
DATABASE_URL="postgresql://user:password@ep-xxx.us-east-2.aws.neon.tech/extrahand_payment?sslmode=require&connection_limit=10&pool_timeout=30&connect_timeout=10"

# Production (Cloud SQL with pgBouncer)
DATABASE_URL="postgresql://user:password@localhost/extrahand_payment?host=/cloudsql/PROJECT_ID:REGION:INSTANCE&connection_limit=15&pool_timeout=20"
```

### 3. Prisma Client Singleton Pattern

Create a shared Prisma client with optimized settings:

**File: `Adminportal/services/shared/src/db/prisma-client.ts`**

```typescript
import { PrismaClient } from '@prisma/client';
import { logger } from '../utils/logger';

// Prisma client singleton
let prisma: PrismaClient;

// Connection pool configuration
const connectionPoolConfig = {
  // Maximum number of connections in pool
  connection_limit: parseInt(process.env.DB_CONNECTION_LIMIT || '10'),
  
  // Maximum time to wait for a connection (seconds)
  pool_timeout: parseInt(process.env.DB_POOL_TIMEOUT || '20'),
  
  // Connection timeout (seconds)
  connect_timeout: parseInt(process.env.DB_CONNECT_TIMEOUT || '10'),
};

function createPrismaClient() {
  const client = new PrismaClient({
    datasources: {
      db: {
        url: process.env.DATABASE_URL,
      },
    },
    log: process.env.NODE_ENV === 'production' 
      ? ['error', 'warn']
      : ['query', 'error', 'warn'],
  });

  // Enable query logging in development
  if (process.env.NODE_ENV !== 'production') {
    client.$on('query', (e: any) => {
      logger.debug('Query', {
        query: e.query,
        duration: `${e.duration}ms`,
        params: e.params,
      });
    });
  }

  // Connection lifecycle logging
  client.$on('error', (e: any) => {
    logger.error('Prisma error', e);
  });

  return client;
}

export function getPrismaClient(): PrismaClient {
  if (!prisma) {
    prisma = createPrismaClient();
  }
  return prisma;
}

// Graceful shutdown
export async function disconnectPrisma() {
  if (prisma) {
    await prisma.$disconnect();
    logger.info('Disconnected from database');
  }
}

// Export singleton instance
export default getPrismaClient();
```

### 4. Recommended Pool Sizes by Service

```typescript
// Service-specific connection limits
const POOL_SIZES = {
  'auth-service': 5,        // Low traffic
  'payments-service': 15,   // High traffic
  'refunds-service': 8,     // Medium traffic
  'settlements-service': 8, // Medium traffic
  'reporting-service': 10,  // Medium-high traffic
  'webhook-service': 12,    // High traffic (burst)
  'dispute-service': 5,     // Low traffic
  'payouts-service': 8,     // Medium traffic
  'apikeys-service': 3,     // Very low traffic
};
```

### 5. PostgreSQL Server Configuration

For Cloud SQL or self-hosted PostgreSQL:

```sql
-- Maximum connections (adjust based on instance size)
ALTER SYSTEM SET max_connections = 200;

-- Shared buffers (25% of RAM)
ALTER SYSTEM SET shared_buffers = '2GB';

-- Work memory per query
ALTER SYSTEM SET work_mem = '16MB';

-- Maintenance work memory
ALTER SYSTEM SET maintenance_work_mem = '512MB';

-- Effective cache size (50-75% of RAM)
ALTER SYSTEM SET effective_cache_size = '6GB';

-- Connection timeouts
ALTER SYSTEM SET statement_timeout = '30s';
ALTER SYSTEM SET idle_in_transaction_session_timeout = '60s';

-- Logging
ALTER SYSTEM SET log_min_duration_statement = 1000; -- Log slow queries (>1s)
ALTER SYSTEM SET log_connections = 'on';
ALTER SYSTEM SET log_disconnections = 'on';

-- Reload configuration
SELECT pg_reload_conf();
```

## Redis Connection Pool Configuration

### 1. IORedis Client Configuration

**File: `Adminportal/services/shared/src/cache/redis-client.ts`**

```typescript
import Redis, { RedisOptions } from 'ioredis';
import { logger } from '../utils/logger';

const redisConfig: RedisOptions = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  password: process.env.REDIS_PASSWORD,
  db: parseInt(process.env.REDIS_DB || '0'),
  
  // Connection pool settings
  maxRetriesPerRequest: 3,
  enableReadyCheck: true,
  enableOfflineQueue: true,
  
  // Connection timeout
  connectTimeout: 10000, // 10 seconds
  
  // Keep-alive settings
  keepAlive: 30000, // 30 seconds
  
  // Retry strategy
  retryStrategy(times) {
    const delay = Math.min(times * 50, 2000);
    logger.warn(`Redis retry attempt ${times}, delay: ${delay}ms`);
    return delay;
  },
  
  // Reconnect on error
  reconnectOnError(err) {
    const targetError = 'READONLY';
    if (err.message.includes(targetError)) {
      return true; // Reconnect for readonly errors
    }
    return false;
  },
  
  // Command timeout
  commandTimeout: 5000, // 5 seconds
  
  // Lazy connection
  lazyConnect: false,
};

// Redis client singleton
let redisClient: Redis;

export function getRedisClient(): Redis {
  if (!redisClient) {
    redisClient = new Redis(redisConfig);
    
    redisClient.on('connect', () => {
      logger.info('Connected to Redis');
    });
    
    redisClient.on('ready', () => {
      logger.info('Redis client ready');
    });
    
    redisClient.on('error', (err) => {
      logger.error('Redis error', err);
    });
    
    redisClient.on('close', () => {
      logger.warn('Redis connection closed');
    });
    
    redisClient.on('reconnecting', () => {
      logger.info('Reconnecting to Redis...');
    });
  }
  
  return redisClient;
}

// Graceful shutdown
export async function disconnectRedis() {
  if (redisClient) {
    await redisClient.quit();
    logger.info('Disconnected from Redis');
  }
}

export default getRedisClient();
```

### 2. Redis Cluster Configuration (for high availability)

```typescript
import { Cluster } from 'ioredis';

const redisCluster = new Cluster(
  [
    { host: 'redis-node-1', port: 6379 },
    { host: 'redis-node-2', port: 6379 },
    { host: 'redis-node-3', port: 6379 },
  ],
  {
    redisOptions: {
      password: process.env.REDIS_PASSWORD,
    },
    clusterRetryStrategy(times) {
      return Math.min(100 * times, 2000);
    },
    enableOfflineQueue: true,
    scaleReads: 'slave', // Read from slaves
    maxRedirections: 16,
  }
);
```

### 3. Redis Configuration (redis.conf)

```conf
# Memory management
maxmemory 2gb
maxmemory-policy allkeys-lru

# Persistence (for critical data)
appendonly yes
appendfsync everysec

# Connection limits
maxclients 10000
timeout 300

# TCP keepalive
tcp-keepalive 300

# Slow log
slowlog-log-slower-than 10000
slowlog-max-len 128

# Client output buffer limits
client-output-buffer-limit normal 0 0 0
client-output-buffer-limit replica 256mb 64mb 60
client-output-buffer-limit pubsub 32mb 8mb 60
```

## Environment Variables

Add to each service's `.env`:

```bash
# PostgreSQL
DATABASE_URL="postgresql://user:password@host:5432/db?schema=public"
DB_CONNECTION_LIMIT=10
DB_POOL_TIMEOUT=20
DB_CONNECT_TIMEOUT=10

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_DB=0
REDIS_MAX_RETRIES=3
REDIS_CONNECT_TIMEOUT=10000
```

## Monitoring Queries

### PostgreSQL Pool Monitoring

```sql
-- Active connections
SELECT count(*) FROM pg_stat_activity;

-- Connections by state
SELECT state, count(*) 
FROM pg_stat_activity 
GROUP BY state;

-- Long-running queries
SELECT pid, now() - pg_stat_activity.query_start AS duration, query 
FROM pg_stat_activity 
WHERE (now() - pg_stat_activity.query_start) > interval '5 seconds'
ORDER BY duration DESC;

-- Connection pool usage
SELECT 
  datname,
  numbackends as connections,
  xact_commit as commits,
  xact_rollback as rollbacks
FROM pg_stat_database
WHERE datname = 'extrahand_payment';
```

### Redis Monitoring

```bash
# Connected clients
redis-cli INFO clients

# Memory usage
redis-cli INFO memory

# Command stats
redis-cli INFO commandstats

# Slow log
redis-cli SLOWLOG GET 10
```

## Load Testing Recommendations

Use tools like:
- **Apache JMeter** for API load testing
- **k6** for performance testing
- **artillery** for load testing

Example k6 script:

```javascript
import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '2m', target: 100 },  // Ramp up
    { duration: '5m', target: 100 },  // Steady state
    { duration: '2m', target: 0 },    // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'], // 95% under 500ms
    http_req_failed: ['rate<0.01'],   // Error rate < 1%
  },
};

export default function() {
  const res = http.get('https://api.extrahand.com/api/payments');
  check(res, {
    'status is 200': (r) => r.status === 200,
  });
  sleep(1);
}
```

## Troubleshooting

### Connection Pool Exhaustion

**Symptoms:**
- `Error: Timeout acquiring connection from pool`
- High connection counts in monitoring

**Solutions:**
1. Increase `connection_limit`
2. Check for connection leaks (unclosed connections)
3. Implement connection retry logic
4. Use connection pooler (PgBouncer)

### Slow Queries

**Symptoms:**
- High query duration
- Timeouts

**Solutions:**
1. Add database indexes
2. Optimize queries (use EXPLAIN ANALYZE)
3. Increase `work_mem` for complex queries
4. Use query result caching

### Redis Connection Issues

**Symptoms:**
- Connection timeouts
- Frequent reconnections

**Solutions:**
1. Check network latency
2. Adjust retry strategy
3. Use Redis Cluster for HA
4. Monitor Redis memory usage

## Best Practices

1. **Always close connections** - Use `finally` blocks or `try-with-resources`
2. **Monitor pool metrics** - Track active, idle, waiting connections
3. **Set appropriate timeouts** - Prevent hanging connections
4. **Use connection pooling** - Don't create new connections per request
5. **Implement circuit breakers** - Prevent cascade failures
6. **Load test regularly** - Verify pool settings under load
7. **Log slow queries** - Identify performance bottlenecks
8. **Use read replicas** - Distribute read load
9. **Implement caching** - Reduce database load
10. **Monitor resource usage** - CPU, memory, disk I/O
