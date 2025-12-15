import { Request, Response } from 'express';
import { DisputeService } from '../services/dispute.service';
import { asyncHandler } from '@extrahand/shared';
import { 
  GetDisputesQuerySchema,
  CreateDisputeSchema,
  UpdateDisputeSchema,
  SubmitDisputeResponseSchema
} from '../dtos/dispute.dto';

const disputeService = new DisputeService();

export class DisputeController {
  /**
   * GET /disputes
   */
  listDisputes = asyncHandler(async (req: Request, res: Response) => {
    const query = GetDisputesQuerySchema.parse(req.query);
    const result = await disputeService.listDisputes(query);

    res.json({
      success: true,
      data: result.data,
      pagination: result.pagination,
    });
  });

  /**
   * GET /disputes/:id
   */
  getDisputeById = asyncHandler(async (req: Request, res: Response) => {
    const dispute = await disputeService.getDisputeById(req.params.id);
    res.json({
      success: true,
      data: dispute,
    });
  });

  /**
   * POST /disputes
   */
  createDispute = asyncHandler(async (req: Request, res: Response) => {
    const body = CreateDisputeSchema.parse(req.body);
    const dispute = await disputeService.createDispute(body);

    res.status(201).json({
      success: true,
      data: dispute,
    });
  });

  /**
   * PATCH /disputes/:id
   */
  updateDispute = asyncHandler(async (req: Request, res: Response) => {
    const body = UpdateDisputeSchema.parse(req.body);
    const dispute = await disputeService.updateDispute(req.params.id, body);

    res.json({
      success: true,
      data: dispute,
    });
  });

  /**
   * POST /disputes/:id/respond
   */
  submitDisputeResponse = asyncHandler(async (req: Request, res: Response) => {
    const body = SubmitDisputeResponseSchema.parse(req.body);
    const result = await disputeService.submitDisputeResponse(body);

    res.json({
      success: true,
      data: result,
    });
  });

  /**
   * POST /disputes/:id/evidence
   */
  uploadEvidence = asyncHandler(async (req: Request, res: Response) => {
    // In a real implementation, this would handle file uploads
    // For now, we'll just accept evidence URLs in the request body
    const dispute = await disputeService.addEvidence(req.params.id, req.body.evidenceUrls);

    res.json({
      success: true,
      data: dispute,
    });
  });
}