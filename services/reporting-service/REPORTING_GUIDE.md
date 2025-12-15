# Reporting Service - Complete Implementation Guide

## Overview

The Reporting Service is a comprehensive reporting engine for the ExtraHand Payment Admin Portal. It provides automated report generation, scheduled jobs, caching, and multiple export formats.

## Features

### 📊 Report Types

1. **Daily Transactions Report**
   - All captured payments with fees and customer details
   - Includes payment ID, order ID, amount, fees, GST, and net amount
   - Format: CSV

2. **Monthly Settlements Report**
   - Settlement summary with UTR and net amounts
   - Includes fees, tax, and net settlement amounts
   - Format: CSV

3. **GST Summary Report**
   - GST breakdown by period (CGST, SGST, IGST)
   - Taxable amount and total GST calculations
   - Format: CSV

4. **Commission Summary Report**
   - Platform and gateway fees with net commission
   - Transaction volume and total amounts
   - Format: CSV

5. **Refund Summary Report**
   - Processed refunds with fee refunds
   - Reason tracking and approval information
   - Format: CSV

6. **Payment Invoices**
   - Professional PDF invoices for individual payments
   - Itemized breakdown with fees and taxes
   - Format: PDF

### 🔄 Automated Report Generation

- **Daily Reports**: Run automatically at 6 AM every day
- **Monthly Reports**: Run on the 1st of each month at 8 AM
- **GST Reports**: Run on the 5th of each month at 9 AM

### 💾 Caching Layer

- Redis-based caching for 72 hours
- Automatic cache invalidation
- Improved performance for frequently accessed reports

### 🔐 Secure Downloads

- Signed URLs with expiration
- One-time use tokens
- Authentication-protected endpoints

## Installation

```bash
cd services/reporting-service
npm install
```

## Dependencies

```json
{
  "pdfkit": "^0.14.0",
  "csv-writer": "^1.6.0",
  "puppeteer": "^21.6.0",
  "uuid": "^9.0.1",
  "bullmq": "^4.12.3",
  "ioredis": "^5.3.2"
}
```

## Environment Variables

```env
PORT=5005
NODE_ENV=development
SERVICE_NAME=reporting-service

# Database
DATABASE_URL=postgresql://user:password@localhost:5432/extrahand_admin

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=

# JWT
JWT_SECRET=your-jwt-secret-key
JWT_EXPIRES_IN=7d

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100

# App URL (for signed URLs)
APP_URL=http://localhost:5005
```

## API Endpoints

### Dashboard & Analytics

#### GET /api/reports/dashboard
Get dashboard statistics

**Query Parameters:**
- `startDate` (optional): Start date for statistics
- `endDate` (optional): End date for statistics

**Response:**
```json
{
  "success": true,
  "data": {
    "totalPayments": 1234,
    "capturedPayments": 1100,
    "totalRevenue": 12345678,
    "totalFees": 123456,
    "totalRefunds": 23456,
    "successRate": 0.89,
    "avgTransactionValue": 11223
  }
}
```

#### GET /api/reports/chart
Get chart data for visualization

**Query Parameters:**
- `startDate` (required): Start date
- `endDate` (required): End date
- `groupBy` (required): hour | day | week | month

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "date": "2024-01-01",
      "count": 100,
      "amount": 1000000
    }
  ]
}
```

#### GET /api/reports/kpi/:kpi
Get specific KPI data

**Parameters:**
- `kpi`: revenue | transactions | success_rate | refund_rate

**Query Parameters:**
- `startDate` (required): Start date
- `endDate` (required): End date

**Response:**
```json
{
  "success": true,
  "data": {
    "value": 123456
  }
}
```

### Report Management

#### GET /api/reports/list
List all generated reports

**Query Parameters:**
- `page` (optional, default: 1): Page number
- `limit` (optional, default: 20): Items per page
- `type` (optional): Filter by report type
- `status` (optional): Filter by status

**Response:**
```json
{
  "success": true,
  "data": {
    "reports": [
      {
        "id": "uuid",
        "type": "daily_transactions",
        "format": "csv",
        "status": "generated",
        "startDate": "2024-01-01",
        "endDate": "2024-01-31",
        "generatedAt": "2024-01-31T10:00:00Z",
        "createdAt": "2024-01-31T09:00:00Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 100,
      "pages": 5
    }
  }
}
```

#### POST /api/reports/generate
Generate a report (legacy endpoint)

**Request Body:**
```json
{
  "type": "daily_transactions",
  "format": "csv",
  "startDate": "2024-01-01",
  "endDate": "2024-01-31"
}
```

#### POST /api/reports/queue/:type
Queue a report generation job

**Parameters:**
- `type`: daily_transactions | monthly_settlements | gst_summary | commission_summary | refund_summary

**Request Body:**
```json
{
  "startDate": "2024-01-01",
  "endDate": "2024-01-31"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "jobId": "job-uuid",
    "message": "Report generation queued successfully"
  }
}
```

### Report Downloads

#### GET /api/reports/download/:id
Download a generated report

**Parameters:**
- `id`: Report ID

**Response:** File download (CSV, PDF, or JSON)

#### GET /api/reports/download/:id/signed-url
Get a signed URL for downloading a report

**Parameters:**
- `id`: Report ID

**Query Parameters:**
- `expiresIn` (optional, default: 3600): Expiration time in seconds

**Response:**
```json
{
  "success": true,
  "data": {
    "url": "http://localhost:5005/api/reports/download/signed/token",
    "expiresAt": "2024-01-31T11:00:00Z"
  }
}
```

#### GET /api/reports/download/signed/:token
Download report using signed URL

**Parameters:**
- `token`: Signed URL token

**Response:** File download (one-time use, token invalidated after download)

### Invoice Generation

#### POST /api/reports/invoice/:paymentId
Generate a PDF invoice for a payment

**Parameters:**
- `paymentId`: Payment ID

**Response:**
```json
{
  "success": true,
  "data": {
    "jobId": "job-uuid",
    "message": "Invoice generation queued successfully"
  }
}
```

## Background Workers

The reporting service uses BullMQ for background job processing.

### Starting the Worker

```bash
# In production, run as a separate process
npm run worker
```

### Scheduled Jobs

1. **Daily Transactions** - Cron: `0 6 * * *` (6 AM daily)
2. **Monthly Settlements** - Cron: `0 8 1 * *` (8 AM on 1st of month)
3. **GST Summary** - Cron: `0 9 5 * *` (9 AM on 5th of month)

### Queue Management

```typescript
import { queueReportGeneration } from './workers/report-jobs';

// Queue a custom report
const jobId = await queueReportGeneration('daily_transactions', {
  startDate: '2024-01-01',
  endDate: '2024-01-31'
});
```

## Report Generators

### PDF Generator

Located in `src/utils/pdf-generator.ts`

```typescript
import { PDFGenerator } from './utils/pdf-generator';

// Generate invoice
const pdfBuffer = await PDFGenerator.generateInvoice(invoiceData);

// Generate custom report
const pdfBuffer = await PDFGenerator.generateReport(reportData);
```

### CSV Generator

Located in `src/utils/csv-generator.ts`

```typescript
import { CSVGenerator } from './utils/csv-generator';

// Generate daily transactions CSV
await CSVGenerator.generateDailyTransactions(transactions, outputPath);

// Generate monthly settlements CSV
await CSVGenerator.generateMonthlySettlements(settlements, outputPath);

// Generate GST summary CSV
await CSVGenerator.generateGSTSummary(gstData, outputPath);
```

## Caching

Reports are cached for 72 hours using Redis.

```typescript
import { ReportCacheService } from './services/report-cache.service';

// Get cached report
const cached = await ReportCacheService.get(cacheKey);

// Set report in cache
await ReportCacheService.set(cacheKey, reportData, 72 * 60 * 60);

// Delete cache
await ReportCacheService.delete(cacheKey);

// Delete pattern
await ReportCacheService.deletePattern('report:daily_transactions:*');
```

## Admin UI

### Reports Page

Located at `/admin/reports`

Features:
- Visual report type selection
- Date range picker
- Report generation
- Download generated reports
- Report status tracking

### Usage

1. **Select Report Type**: Click on a report card to select the report type
2. **Choose Date Range**: Set the start and end dates
3. **Generate Report**: Click "Generate Report" to queue the job
4. **Download**: Once generated, download the report from the list below

## Development

### Run in Development

```bash
npm run dev
```

### Build

```bash
npm run build
```

### Run Production

```bash
npm start
```

## Testing

```bash
npm test
```

## Docker

```bash
# Build
docker build -t reporting-service .

# Run
docker run -p 5005:5005 reporting-service
```

## Monitoring

- All report generation jobs are logged
- Cache hits/misses are tracked
- Failed jobs are automatically retried (3 attempts)
- Health check endpoint: `GET /health`

## Security

- JWT authentication required for all endpoints
- Rate limiting: 100 requests per 15 minutes
- Signed URLs for secure downloads
- One-time use tokens
- Audit logging for all report operations

## Troubleshooting

### Reports not generating

1. Check Redis connection
2. Check BullMQ worker is running
3. Check database connection
4. Check logs for errors

### PDF generation fails

1. Ensure pdfkit is installed
2. Check write permissions for temp files
3. Check memory limits

### CSV generation fails

1. Ensure csv-writer is installed
2. Check file system permissions
3. Verify data format

## Future Enhancements

- [ ] Excel (XLSX) export format
- [ ] Custom report builder
- [ ] Email delivery of reports
- [ ] Report scheduling UI
- [ ] Real-time report generation progress
- [ ] Report templates
- [ ] Multi-currency support
- [ ] Advanced filtering options
