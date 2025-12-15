import { Request, Response } from 'express';
import { ApiKeyService } from '../services/apikey.service';
import { asyncHandler } from '@extrahand/shared';
import { 
  GetApiKeysQuerySchema,
  CreateApiKeySchema,
  UpdateApiKeySchema
} from '../dtos/apikey.dto';

const apiKeyService = new ApiKeyService();

export class ApiKeyController {
  /**
   * GET /apikeys
   */
  listApiKeys = asyncHandler(async (req: Request, res: Response) => {
    const query = GetApiKeysQuerySchema.parse(req.query);
    const result = await apiKeyService.listApiKeys(query);

    res.json({
      success: true,
      data: result.data,
      pagination: result.pagination,
    });
  });

  /**
   * GET /apikeys/:id
   */
  getApiKeyById = asyncHandler(async (req: Request, res: Response) => {
    const apiKey = await apiKeyService.getApiKeyById(req.params.id);
    res.json({
      success: true,
      data: apiKey,
    });
  });

  /**
   * POST /apikeys
   */
  createApiKey = asyncHandler(async (req: Request, res: Response) => {
    const body = CreateApiKeySchema.parse(req.body);
    // Get user ID from authenticated user
    const userId = (req as any).user?.id || 'unknown';
    const result = await apiKeyService.createApiKey(body, userId);

    res.status(201).json({
      success: true,
      data: result,
    });
  });

  /**
   * PATCH /apikeys/:id
   */
  updateApiKey = asyncHandler(async (req: Request, res: Response) => {
    const body = UpdateApiKeySchema.parse(req.body);
    const apiKey = await apiKeyService.updateApiKey(req.params.id, body);

    res.json({
      success: true,
      data: apiKey,
    });
  });

  /**
   * POST /apikeys/:id/revoke
   */
  revokeApiKey = asyncHandler(async (req: Request, res: Response) => {
    const apiKey = await apiKeyService.revokeApiKey(req.params.id);

    res.json({
      success: true,
      data: apiKey,
    });
  });

  /**
   * DELETE /apikeys/:id
   */
  deleteApiKey = asyncHandler(async (req: Request, res: Response) => {
    await apiKeyService.deleteApiKey(req.params.id);

    res.json({
      success: true,
      message: 'API key deleted successfully',
    });
  });
}