# WebSocket Service

This service provides real-time updates for the ExtraHand Payment Admin Portal using WebSocket connections.

## Features

- Real-time payment updates
- Real-time refund updates
- Real-time settlement updates
- Real-time payout updates
- Authenticated WebSocket connections
- Room-based messaging
- Automatic reconnection handling

## Environment Variables

See [.env.example](.env.example) for required environment variables.

## API Endpoints

### HTTP Endpoints

- `GET /health` - Health check endpoint

### WebSocket Events

#### Incoming Events (Client to Server)

- `join_room` - Join a specific room
- `leave_room` - Leave a specific room

#### Outgoing Events (Server to Client)

- `payment_update` - Payment status updates
- `refund_update` - Refund status updates
- `settlement_update` - Settlement status updates
- `payout_update` - Payout status updates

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
docker build -t extrahand/websocket-service .

# Run
docker run -p 5009:5009 extrahand/websocket-service
```