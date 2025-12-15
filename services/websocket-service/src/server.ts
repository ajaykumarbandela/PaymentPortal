import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { jwtAuthMiddleware, logger } from '@extrahand/shared';

dotenv.config();

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 5009;

app.use(helmet());
app.use(cors());

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    service: 'websocket-service', 
    timestamp: new Date().toISOString() 
  });
});

// Create Socket.IO server
const io = new Server(server, {
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:3002',
    methods: ['GET', 'POST'],
    credentials: true
  },
  transports: ['websocket']
});

// Authentication middleware for WebSocket connections
io.use((socket, next) => {
  const token = socket.handshake.auth.token;
  
  if (!token) {
    return next(new Error('Authentication error: No token provided'));
  }
  
  try {
    // Verify JWT token
    const decoded = jwtAuthMiddleware.verifyToken(token);
    (socket as any).userId = decoded.userId;
    (socket as any).userRole = decoded.role;
    next();
  } catch (error) {
    next(new Error('Authentication error: Invalid token'));
  }
});

// Handle WebSocket connections
io.on('connection', (socket) => {
  logger.info('User connected', { userId: (socket as any).userId });
  
  // Join user-specific room
  socket.join(`user:${(socket as any).userId}`);
  
  // Handle disconnections
  socket.on('disconnect', (reason) => {
    logger.info('User disconnected', { userId: (socket as any).userId, reason });
  });
  
  // Handle custom events (if needed)
  socket.on('join_room', (room) => {
    socket.join(room);
    logger.info('User joined room', { userId: (socket as any).userId, room });
  });
  
  socket.on('leave_room', (room) => {
    socket.leave(room);
    logger.info('User left room', { userId: (socket as any).userId, room });
  });
});

// Function to emit events to specific users or rooms
export const emitToUser = (userId: string, event: string, data: any) => {
  io.to(`user:${userId}`).emit(event, data);
};

export const emitToRoom = (room: string, event: string, data: any) => {
  io.to(room).emit(event, data);
};

export const emitToAll = (event: string, data: any) => {
  io.emit(event, data);
};

server.listen(PORT, () => {
  logger.info(`WebSocket service listening on port ${PORT}`);
});

export default server;