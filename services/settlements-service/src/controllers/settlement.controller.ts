import { Request, Response } from 'express';
import { SettlementService } from '../services/settlement.service';
import { asyncHandler } from '@extrahand/shared';
import { GetSettlementsQuerySchema, ReconcileSettlementsSchema, ExportSettlementsSchema } from '../dtos/settlement.dto';

const settlementService = new SettlementService();

export class SettlementController {
  /**
   * GET /settlements
   */
  listSettlements = asyncHandler(async (req: Request, res: Response) => {
    const query = GetSettlementsQuerySchema.parse(req.query);
    const result = await settlementService.listSettlements(query);

    res.json({
      success: true,
      data: result.data,
      pagination: result.pagination,
    });
  });

  /**
   * GET /settlements/:id
   */
  getSettlementById = asyncHandler(async (req: Request, res: Response) => {
    const settlement = await settlementService.getSettlementById(req.params.id);
    res.json({
      success: true,
      data: settlement,
    });
  });

  /**
   * POST /settlements/reconcile
   */
  reconcileSettlements = asyncHandler(async (req: Request, res: Response) => {
    const body = ReconcileSettlementsSchema.parse(req.body);
    const report = await settlementService.reconcileSettlements(new Date(body.date));
    
    res.json({
      success: true,
      data: report,
    });
  });

  /**
   * GET /settlements/export
   */
  exportSettlements = asyncHandler(async (req: Request, res: Response) => {
    const query = ExportSettlementsSchema.parse(req.query);
    const data = await settlementService.exportSettlements(query);
    
    res.setHeader('Content-Disposition', `attachment; filename=settlements-export.${query.format}`);
    res.setHeader('Content-Type', query.format === 'csv' ? 'text/csv' : 'application/json');
    res.send(data);
  });
}