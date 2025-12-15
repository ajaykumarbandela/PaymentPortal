import { SettlementService } from './settlement.service';

describe('SettlementService', () => {
  let settlementService: SettlementService;

  beforeEach(() => {
    settlementService = new SettlementService();
  });

  describe('listSettlements', () => {
    it('should list settlements with default pagination', async () => {
      const result = await settlementService.listSettlements({
        page: 1,
        limit: 20,
      });
      
      expect(result).toHaveProperty('data');
      expect(result).toHaveProperty('pagination');
      expect(result.pagination.page).toBe(1);
      expect(result.pagination.limit).toBe(20);
    });
  });

  describe('getSettlementById', () => {
    it('should throw error for non-existent settlement', async () => {
      await expect(settlementService.getSettlementById('non-existent-id'))
        .rejects
        .toThrow('Settlement not found');
    });
  });

  describe('exportSettlements', () => {
    it('should export settlements in CSV format', async () => {
      const result = await settlementService.exportSettlements({
        format: 'csv',
      });
      
      expect(typeof result).toBe('string');
      expect(result).toContain('Settlement ID,Amount,Fee,Tax,Net Amount,Status,Date,UTR');
    });

    it('should export settlements in JSON format', async () => {
      const result = await settlementService.exportSettlements({
        format: 'json',
      });
      
      expect(typeof result).toBe('string');
      expect(() => JSON.parse(result)).not.toThrow();
    });
  });
});