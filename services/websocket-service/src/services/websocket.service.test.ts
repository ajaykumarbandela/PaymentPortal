import { Server } from 'socket.io';
import { createServer } from 'http';
import { emitToUser, emitToRoom, emitToAll } from '../server';

// Mock Socket.IO server
const mockIo = {
  to: jest.fn().mockReturnThis(),
  emit: jest.fn(),
};

// Mock HTTP server
const mockServer = createServer();

jest.mock('socket.io', () => {
  return {
    Server: jest.fn().mockImplementation(() => mockIo),
  };
});

describe('WebSocketService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('emitToUser', () => {
    it('should emit event to specific user', () => {
      emitToUser('user123', 'payment_update', { id: 'p1', status: 'captured' });
      
      expect(mockIo.to).toHaveBeenCalledWith('user:user123');
      expect(mockIo.emit).toHaveBeenCalledWith('payment_update', { id: 'p1', status: 'captured' });
    });
  });

  describe('emitToRoom', () => {
    it('should emit event to specific room', () => {
      emitToRoom('room123', 'refund_update', { id: 'r1', status: 'processed' });
      
      expect(mockIo.to).toHaveBeenCalledWith('room123');
      expect(mockIo.emit).toHaveBeenCalledWith('refund_update', { id: 'r1', status: 'processed' });
    });
  });

  describe('emitToAll', () => {
    it('should emit event to all connected clients', () => {
      emitToAll('settlement_update', { id: 's1', status: 'completed' });
      
      expect(mockIo.emit).toHaveBeenCalledWith('settlement_update', { id: 's1', status: 'completed' });
    });
  });
});