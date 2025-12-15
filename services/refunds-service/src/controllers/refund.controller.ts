import { Request, Response } from 'express';
import { RefundService } from '../services/refund.service';
import { asyncHandler } from '@extrahand/shared';

const refundService = new RefundService();

export class RefundController {
  createRefund = asyncHandler(async (req: Request, res: Response) => {
    const refund = await refundService.createRefund(req.body, req.user!.userId);
    res.status(201).json({ success: true, data: refund });
  });

  approveRefund = asyncHandler(async (req: Request, res: Response) => {
    const refund = await refundService.approveRefund(
      req.params.id,
      req.user!.userId,
      req.body
    );
    res.json({ success: true, data: refund });
  });

  rejectRefund = asyncHandler(async (req: Request, res: Response) => {
    const refund = await refundService.rejectRefund(
      req.params.id,
      req.user!.userId,
      req.body
    );
    res.json({ success: true, data: refund });
  });

  getRefundById = asyncHandler(async (req: Request, res: Response) => {
    const refund = await refundService.getRefundById(req.params.id);
    res.json({ success: true, data: refund });
  });

  listRefunds = asyncHandler(async (req: Request, res: Response) => {
    const result = await refundService.listRefunds(req.query as any);
    res.json({ success: true, ...result });
  });
}
