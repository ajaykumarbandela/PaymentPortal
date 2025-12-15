# API Keys Service

This service manages API keys for the ExtraHand Payment Admin Portal.

## Features

- Create and manage API keys
- Secure key generation and storage
- Key expiration and revocation
- Permission-based access control
- Key usage tracking

## API Endpoints

### API Keys

- `GET /api/apikeys` - List API keys with filters
- `GET /api/apikeys/:id` - Get API key by ID
- `POST /api/apikeys` - Create a new API key
- `PATCH /api/apikeys/:id` - Update API key details
- `POST /api/apikeys/:id/revoke` - Revoke an API key
- `DELETE /api/apikeys/:id` - Delete an API key permanently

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
docker build -t extrahand/apikeys-service .

# Run
docker run -p 5010:5010 extrahand/apikeys-service
```