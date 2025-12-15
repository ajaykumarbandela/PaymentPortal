# Payouts Service

This service handles vendor payouts in the ExtraHand Payment Admin Portal.

## Features

- Create and manage vendor payouts
- Bulk payout processing
- Payout status tracking
- Integration with Razorpay for actual fund transfers
- Webhook handling for payout status updates
- Vendor management

## API Endpoints

### Payouts

- `GET /api/payouts` - List payouts with filters
- `GET /api/payouts/:id` - Get payout by ID
- `POST /api/payouts` - Create a new payout
- `POST /api/payouts/bulk` - Create multiple payouts
- `PATCH /api/payouts/:id` - Update payout details
- `POST /api/payouts/:id/cancel` - Cancel a pending payout
- `POST /api/payouts/:id/process` - Process a payout (initiate transfer)

### Vendors

- `GET /api/vendors` - List vendors
- `GET /api/vendors/:id` - Get vendor by ID
- `POST /api/vendors` - Create a new vendor
- `PATCH /api/vendors/:id` - Update vendor details

## Environment Variables

See [.env.example](.env.example) for required environment variables.

## Running the Service

```bash
# Development
npm run dev

# Production
npm run build
npm start
```

## Docker

```bash
# Build
docker build -t extrahand/payouts-service .

# Run
docker run -p 5008:5008 extrahand/payouts-service
```