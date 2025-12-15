import { Request, Response } from 'express';
import { PayoutService } from '../services/payout.service';
import { asyncHandler } from '@extrahand/shared';
import { 
  GetPayoutsQuerySchema,
  CreatePayoutSchema,
  UpdatePayoutSchema,
  BulkPayoutSchema,
  CancelPayoutSchema
} from '../dtos/payout.dto';

const payoutService = new PayoutService();

export class PayoutController {
  /**
   * GET /payouts
   */
  listPayouts = asyncHandler(async (req: Request, res: Response) => {
    const query = GetPayoutsQuerySchema.parse(req.query);
    const result = await payoutService.listPayouts(query);

    res.json({
      success: true,
      data: result.data,
      pagination: result.pagination,
    });
  });

  /**
   * GET /payouts/:id
   */
  getPayoutById = asyncHandler(async (req: Request, res: Response) => {
    const payout = await payoutService.getPayoutById(req.params.id);
    res.json({
      success: true,
      data: payout,
    });
  });

  /**
   * POST /payouts
   */
  createPayout = asyncHandler(async (req: Request, res: Response) => {
    const body = CreatePayoutSchema.parse(req.body);
    const payout = await payoutService.createPayout(body);

    res.status(201).json({
      success: true,
      data: payout,
    });
  });

  /**
   * POST /payouts/bulk
   */
  createBulkPayouts = asyncHandler(async (req: Request, res: Response) => {
    const body = BulkPayoutSchema.parse(req.body);
    const results = await payoutService.createBulkPayouts(body);

    res.status(201).json({
      success: true,
      data: results,
    });
  });

  /**
   * PATCH /payouts/:id
   */
  updatePayout = asyncHandler(async (req: Request, res: Response) => {
    const body = UpdatePayoutSchema.parse(req.body);
    const payout = await payoutService.updatePayout(req.params.id, body);

    res.json({
      success: true,
      data: payout,
    });
  });

  /**
   * POST /payouts/:id/cancel
   */
  cancelPayout = asyncHandler(async (req: Request, res: Response) => {
    const body = CancelPayoutSchema.parse(req.body);
    const payout = await payoutService.cancelPayout(req.params.id, body);

    res.json({
      success: true,
      data: payout,
    });
  });

  /**
   * POST /payouts/:id/process
   */
  processPayout = asyncHandler(async (req: Request, res: Response) => {
    const payout = await payoutService.processPayout(req.params.id);

    res.json({
      success: true,
      data: payout,
    });
  });
}