import { DisputeService } from './dispute.service';
import { PrismaClient } from '@prisma/client';

// Mock Prisma client
const mockPrisma = {
  dispute: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    count: jest.fn(),
    upsert: jest.fn(),
  },
  payment: {
    findUnique: jest.fn(),
  },
};

// Mock logger
jest.mock('@extrahand/shared', () => {
  const actual = jest.requireActual('@extrahand/shared');
  return {
    ...actual,
    logger: {
      info: jest.fn(),
      error: jest.fn(),
      warn: jest.fn(),
      debug: jest.fn(),
    },
  };
});

// Mock PrismaClient
jest.mock('@prisma/client', () => {
  return {
    PrismaClient: jest.fn().mockImplementation(() => mockPrisma),
  };
});

describe('DisputeService', () => {
  let disputeService: DisputeService;

  beforeEach(() => {
    disputeService = new DisputeService();
    jest.clearAllMocks();
  });

  describe('listDisputes', () => {
    it('should return paginated disputes', async () => {
      const mockDisputes = [
        { id: '1', amountPaise: 10000, status: 'open', payment: { id: 'p1', orderId: 'order_123' } },
        { id: '2', amountPaise: 20000, status: 'won', payment: { id: 'p2', orderId: 'order_456' } },
      ];
      
      mockPrisma.dispute.findMany.mockResolvedValue(mockDisputes);
      mockPrisma.dispute.count.mockResolvedValue(2);

      const result = await disputeService.listDisputes({
        page: 1,
        limit: 10,
        status: 'open',
      });

      expect(result).toEqual({
        data: mockDisputes,
        pagination: {
          page: 1,
          limit: 10,
          total: 2,
          totalPages: 1,
        },
      });
      
      expect(mockPrisma.dispute.findMany).toHaveBeenCalledWith({
        where: { status: 'open' },
        include: { payment: true },
        skip: 0,
        take: 10,
        orderBy: { createdAt: 'desc' },
      });
    });
  });

  describe('getDisputeById', () => {
    it('should return a dispute by ID', async () => {
      const mockDispute = { 
        id: '1', 
        amountPaise: 10000, 
        status: 'open', 
        payment: { id: 'p1', orderId: 'order_123' } 
      };
      
      mockPrisma.dispute.findUnique.mockResolvedValue(mockDispute);

      const result = await disputeService.getDisputeById('1');

      expect(result).toEqual(mockDispute);
      expect(mockPrisma.dispute.findUnique).toHaveBeenCalledWith({
        where: { id: '1' },
        include: { payment: true },
      });
    });

    it('should throw error if dispute not found', async () => {
      mockPrisma.dispute.findUnique.mockResolvedValue(null);

      await expect(disputeService.getDisputeById('nonexistent')).rejects.toThrow('Dispute not found');
    });
  });

  describe('createDispute', () => {
    it('should create a new dispute', async () => {
      const mockPayment = { id: 'p1', orderId: 'order_123' };
      const mockDispute = { 
        id: '1', 
        disputeId: 'disp_123',
        paymentId: 'p1', 
        amountPaise: 10000, 
        reason: 'Customer dispute',
        reasonCode: 'duplicate',
        evidenceUrls: [],
        status: 'open',
        respondBy: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      };
      
      mockPrisma.payment.findUnique.mockResolvedValue(mockPayment);
      mockPrisma.dispute.create.mockResolvedValue(mockDispute);

      const result = await disputeService.createDispute({
        paymentId: 'p1',
        amountPaise: 10000,
        reason: 'Customer dispute',
        reasonCode: 'duplicate',
        evidenceUrls: [],
      });

      expect(result).toEqual(mockDispute);
      expect(mockPrisma.payment.findUnique).toHaveBeenCalledWith({ where: { id: 'p1' } });
      expect(mockPrisma.dispute.create).toHaveBeenCalled();
    });

    it('should throw error if payment not found', async () => {
      mockPrisma.payment.findUnique.mockResolvedValue(null);

      await expect(disputeService.createDispute({
        paymentId: 'nonexistent',
        amountPaise: 10000,
        reason: 'Customer dispute',
        reasonCode: 'duplicate',
      })).rejects.toThrow('Payment not found');
    });
  });

  describe('handleDisputeWebhook', () => {
    it('should handle dispute.created event', async () => {
      mockPrisma.dispute.upsert.mockResolvedValue({ id: '1', status: 'open' });

      await disputeService.handleDisputeWebhook('dispute.created', {
        dispute_id: 'disp_123',
        payment_id: 'p1',
        amount: 10000,
        reason: 'Customer dispute',
        reason_code: 'duplicate',
        respond_by: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60,
      });

      expect(mockPrisma.dispute.upsert).toHaveBeenCalled();
    });

    it('should handle dispute.won event', async () => {
      mockPrisma.dispute.update.mockResolvedValue({ id: '1', status: 'won' });

      await disputeService.handleDisputeWebhook('dispute.won', {
        dispute_id: 'disp_123',
      });

      expect(mockPrisma.dispute.update).toHaveBeenCalledWith({
        where: { disputeId: 'disp_123' },
        data: {
          status: 'won',
          wonAt: expect.any(Date),
        },
      });
    });
  });
});