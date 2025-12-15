import { PayoutService } from './payout.service';
import { PrismaClient } from '@prisma/client';

// Mock Prisma client
const mockPrisma = {
  payout: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    count: jest.fn(),
    upsert: jest.fn(),
  },
  vendor: {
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

describe('PayoutService', () => {
  let payoutService: PayoutService;

  beforeEach(() => {
    payoutService = new PayoutService();
    jest.clearAllMocks();
  });

  describe('listPayouts', () => {
    it('should return paginated payouts', async () => {
      const mockPayouts = [
        { id: '1', amountPaise: 10000, status: 'pending', vendor: { id: 'v1', name: 'Vendor 1' } },
        { id: '2', amountPaise: 20000, status: 'completed', vendor: { id: 'v2', name: 'Vendor 2' } },
      ];
      
      mockPrisma.payout.findMany.mockResolvedValue(mockPayouts);
      mockPrisma.payout.count.mockResolvedValue(2);

      const result = await payoutService.listPayouts({
        page: 1,
        limit: 10,
        status: 'pending',
      });

      expect(result).toEqual({
        data: mockPayouts,
        pagination: {
          page: 1,
          limit: 10,
          total: 2,
          totalPages: 1,
        },
      });
      
      expect(mockPrisma.payout.findMany).toHaveBeenCalledWith({
        where: { status: 'pending' },
        include: { vendor: true },
        skip: 0,
        take: 10,
        orderBy: { createdAt: 'desc' },
      });
    });
  });

  describe('getPayoutById', () => {
    it('should return a payout by ID', async () => {
      const mockPayout = { 
        id: '1', 
        amountPaise: 10000, 
        status: 'pending', 
        vendor: { id: 'v1', name: 'Vendor 1' } 
      };
      
      mockPrisma.payout.findUnique.mockResolvedValue(mockPayout);

      const result = await payoutService.getPayoutById('1');

      expect(result).toEqual(mockPayout);
      expect(mockPrisma.payout.findUnique).toHaveBeenCalledWith({
        where: { id: '1' },
        include: { vendor: true },
      });
    });

    it('should throw error if payout not found', async () => {
      mockPrisma.payout.findUnique.mockResolvedValue(null);

      await expect(payoutService.getPayoutById('nonexistent')).rejects.toThrow('Payout not found');
    });
  });

  describe('createPayout', () => {
    it('should create a new payout', async () => {
      const mockVendor = { id: 'v1', name: 'Vendor 1' };
      const mockPayout = { 
        id: '1', 
        payoutId: 'payout_123',
        vendorId: 'v1', 
        amountPaise: 10000, 
        currency: 'INR',
        purpose: 'Commission',
        fundAccountId: 'fund_123',
        status: 'pending',
        notes: 'Test payout',
      };
      
      mockPrisma.vendor.findUnique.mockResolvedValue(mockVendor);
      mockPrisma.payout.create.mockResolvedValue(mockPayout);

      const result = await payoutService.createPayout({
        vendorId: 'v1',
        amountPaise: 10000,
        currency: 'INR',
        purpose: 'Commission',
        fundAccountId: 'fund_123',
        notes: 'Test payout',
      });

      expect(result).toEqual(mockPayout);
      expect(mockPrisma.vendor.findUnique).toHaveBeenCalledWith({ where: { id: 'v1' } });
      expect(mockPrisma.payout.create).toHaveBeenCalled();
    });

    it('should throw error if vendor not found', async () => {
      mockPrisma.vendor.findUnique.mockResolvedValue(null);

      await expect(payoutService.createPayout({
        vendorId: 'nonexistent',
        amountPaise: 10000,
        currency: 'INR',
        purpose: 'Commission',
        fundAccountId: 'fund_123',
      })).rejects.toThrow('Vendor not found');
    });
  });

  describe('cancelPayout', () => {
    it('should cancel a pending payout', async () => {
      const mockPayout = { id: '1', status: 'pending' };
      const updatedPayout = { ...mockPayout, status: 'cancelled', cancellationReason: 'No longer needed' };
      
      mockPrisma.payout.findUnique.mockResolvedValue(mockPayout);
      mockPrisma.payout.update.mockResolvedValue(updatedPayout);

      const result = await payoutService.cancelPayout('1', { reason: 'No longer needed' });

      expect(result).toEqual(updatedPayout);
      expect(mockPrisma.payout.update).toHaveBeenCalledWith({
        where: { id: '1' },
        data: {
          status: 'cancelled',
          cancellationReason: 'No longer needed',
          cancelledAt: expect.any(Date),
        },
      });
    });

    it('should throw error if payout is not pending', async () => {
      const mockPayout = { id: '1', status: 'completed' };
      
      mockPrisma.payout.findUnique.mockResolvedValue(mockPayout);

      await expect(payoutService.cancelPayout('1', { reason: 'No longer needed' }))
        .rejects.toThrow('Only pending payouts can be cancelled');
    });
  });

  describe('handlePayoutWebhook', () => {
    it('should handle payout.created event', async () => {
      mockPrisma.payout.upsert.mockResolvedValue({ id: '1', status: 'pending' });

      await payoutService.handlePayoutWebhook('payout.created', {
        payout_id: 'payout_123',
        vendor_id: 'v1',
        amount: 10000,
        currency: 'INR',
        status: 'pending',
        created_at: Math.floor(Date.now() / 1000),
      });

      expect(mockPrisma.payout.upsert).toHaveBeenCalled();
    });

    it('should handle payout.processed event', async () => {
      mockPrisma.payout.update.mockResolvedValue({ id: '1', status: 'completed' });

      await payoutService.handlePayoutWebhook('payout.processed', {
        payout_id: 'payout_123',
        processed_at: Math.floor(Date.now() / 1000),
        reference_id: 'rzp_ref_123',
      });

      expect(mockPrisma.payout.update).toHaveBeenCalledWith({
        where: { payoutId: 'payout_123' },
        data: {
          status: 'completed',
          processedAt: expect.any(Date),
          payoutReferenceId: 'rzp_ref_123',
        },
      });
    });
  });
});