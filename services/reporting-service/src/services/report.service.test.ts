import { ReportService } from './report.service';
import { PrismaClient } from '@prisma/client';

// Mock Prisma client
const mockPrisma = {
  payment: {
    groupBy: jest.fn(),
    findMany: jest.fn(),
  },
  refund: {
    groupBy: jest.fn(),
  },
  settlement: {
    groupBy: jest.fn(),
  },
  payout: {
    groupBy: jest.fn(),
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

describe('ReportService', () => {
  let reportService: ReportService;

  beforeEach(() => {
    reportService = new ReportService();
    jest.clearAllMocks();
  });

  describe('getPaymentSummary', () => {
    it('should return payment summary', async () => {
      const mockSummary = [
        { status: 'captured', _count: { _all: 10 }, _sum: { amountPaise: 100000 } },
        { status: 'failed', _count: { _all: 2 }, _sum: { amountPaise: 5000 } },
      ];
      
      mockPrisma.payment.groupBy.mockResolvedValue(mockSummary);

      const result = await reportService.getPaymentSummary({
        startDate: '2023-01-01',
        endDate: '2023-12-31',
      });

      expect(result).toEqual({
        totalPayments: 12,
        totalAmount: 105000,
        statusBreakdown: [
          { status: 'captured', count: 10, amount: 100000 },
          { status: 'failed', count: 2, amount: 5000 },
        ],
      });
      
      expect(mockPrisma.payment.groupBy).toHaveBeenCalled();
    });
  });

  describe('getRevenueSummary', () => {
    it('should return revenue summary', async () => {
      const mockPayments = [
        { amountPaise: 100000, gatewayFeePaise: 2000, gstPaise: 360, commissionPaise: 5000 },
      ];
      
      const mockRefunds = [
        { amountPaise: 10000, refundedGatewayFeePaise: 200, refundedGstPaise: 36, refundedCommissionPaise: 500 },
      ];
      
      mockPrisma.payment.findMany.mockResolvedValue(mockPayments);
      mockPrisma.refund.findMany.mockResolvedValue(mockRefunds);

      const result = await reportService.getRevenueSummary({
        startDate: '2023-01-01',
        endDate: '2023-12-31',
      });

      expect(result).toEqual({
        grossRevenue: 100000,
        netRevenue: 92440, // 100000 - 2000 - 360 - 5000 + 200 + 36 + 500
        gatewayFees: 1800, // 2000 - 200
        gst: 324, // 360 - 36
        commissions: 4500, // 5000 - 500
      });
      
      expect(mockPrisma.payment.findMany).toHaveBeenCalled();
      expect(mockPrisma.refund.findMany).toHaveBeenCalled();
    });
  });

  describe('getSettlementSummary', () => {
    it('should return settlement summary', async () => {
      const mockSettlements = [
        { amountPaise: 90000, feePaise: 1000, taxPaise: 180 },
      ];
      
      mockPrisma.settlement.groupBy.mockResolvedValue(mockSettlements);

      const result = await reportService.getSettlementSummary({
        startDate: '2023-01-01',
        endDate: '2023-12-31',
      });

      expect(result).toEqual({
        totalSettledAmount: 90000,
        totalFees: 1000,
        totalTax: 180,
        netSettlement: 88820, // 90000 - 1000 - 180
      });
      
      expect(mockPrisma.settlement.groupBy).toHaveBeenCalled();
    });
  });

  describe('getPayoutSummary', () => {
    it('should return payout summary', async () => {
      const mockPayouts = [
        { amountPaise: 50000, status: 'completed' },
        { amountPaise: 10000, status: 'pending' },
      ];
      
      mockPrisma.payout.groupBy.mockResolvedValue(mockPayouts);

      const result = await reportService.getPayoutSummary({
        startDate: '2023-01-01',
        endDate: '2023-12-31',
      });

      expect(result).toEqual({
        totalPayouts: 60000,
        completedPayouts: 50000,
        pendingPayouts: 10000,
      });
      
      expect(mockPrisma.payout.groupBy).toHaveBeenCalled();
    });
  });
});