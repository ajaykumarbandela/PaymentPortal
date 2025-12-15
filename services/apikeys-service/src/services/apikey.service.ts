import { PrismaClient } from '@prisma/client';
import { logger } from '@extrahand/shared';
import { 
  GetApiKeysQuery,
  CreateApiKeyRequest,
  UpdateApiKeyRequest
} from '../dtos/apikey.dto';
import * as crypto from 'crypto';

const prisma = new PrismaClient();

export class ApiKeyService {
  /**
   * Generate a secure API key
   * Format: prefix_randomstring
   */
  private generateApiKey(prefix: string): { key: string, hash: string } {
    const randomBytes = crypto.randomBytes(32).toString('hex');
    const key = `${prefix}_${randomBytes}`;
    const hash = crypto.createHash('sha256').update(key).digest('hex');
    return { key, hash };
  }

  /**
   * List API keys with filters and pagination
   */
  async listApiKeys(query: GetApiKeysQuery) {
    const { page, limit, status, name, sortBy, sortOrder } = query;

    const where: any = {};
    
    if (status) where.status = status;
    if (name) where.name = { contains: name, mode: 'insensitive' };

    const [apiKeys, total] = await Promise.all([
      prisma.apiKey.findMany({
        where,
        select: {
          id: true,
          name: true,
          description: true,
          keyPrefix: true,
          lastUsedAt: true,
          expiresAt: true,
          status: true,
          permissions: true,
          createdAt: true,
          updatedAt: true,
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { 
          [sortBy || 'createdAt']: sortOrder || 'desc' 
        },
      }),
      prisma.apiKey.count({ where }),
    ]);

    return {
      data: apiKeys,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get API key by ID
   */
  async getApiKeyById(apiKeyId: string) {
    const apiKey = await prisma.apiKey.findUnique({
      where: { id: apiKeyId },
    });

    if (!apiKey) {
      throw new Error('API key not found');
    }

    return apiKey;
  }

  /**
   * Create a new API key
   */
  async createApiKey(data: CreateApiKeyRequest, userId: string) {
    // Generate API key
    const prefix = data.name.toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 10);
    const { key, hash } = this.generateApiKey(prefix);

    // Create API key record (store only the hash)
    const apiKey = await prisma.apiKey.create({
      data: {
        name: data.name,
        description: data.description,
        keyHash: hash,
        keyPrefix: prefix,
        expiresAt: data.expiresAt,
        status: 'active',
        permissions: data.permissions || [],
        createdBy: userId,
      },
    });

    logger.info('API key created', { apiKeyId: apiKey.id, userId });
    
    // Return the actual key only on creation (it won't be retrievable later)
    return {
      ...apiKey,
      key, // Include the actual key for first-time use
    };
  }

  /**
   * Update API key
   */
  async updateApiKey(apiKeyId: string, data: UpdateApiKeyRequest) {
    const updateData: any = {};
    
    if (data.name !== undefined) updateData.name = data.name;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.status !== undefined) updateData.status = data.status;
    if (data.permissions !== undefined) updateData.permissions = data.permissions;

    const apiKey = await prisma.apiKey.update({
      where: { id: apiKeyId },
      data: updateData,
    });

    logger.info('API key updated', { apiKeyId });
    return apiKey;
  }

  /**
   * Revoke an API key
   */
  async revokeApiKey(apiKeyId: string) {
    const apiKey = await prisma.apiKey.update({
      where: { id: apiKeyId },
      data: {
        status: 'revoked',
        revokedAt: new Date(),
      },
    });

    logger.info('API key revoked', { apiKeyId });
    return apiKey;
  }

  /**
   * Delete an API key permanently
   */
  async deleteApiKey(apiKeyId: string) {
    await prisma.apiKey.delete({
      where: { id: apiKeyId },
    });

    logger.info('API key deleted', { apiKeyId });
  }

  /**
   * Validate an API key
   */
  async validateApiKey(key: string): Promise<boolean> {
    const parts = key.split('_');
    if (parts.length !== 2) {
      return false;
    }

    const prefix = parts[0];
    const hash = crypto.createHash('sha256').update(key).digest('hex');

    const apiKey = await prisma.apiKey.findFirst({
      where: {
        keyPrefix: prefix,
        keyHash: hash,
        status: 'active',
        OR: [
          { expiresAt: null },
          { expiresAt: { gt: new Date() } }
        ]
      },
    });

    if (apiKey) {
      // Update last used timestamp
      await prisma.apiKey.update({
        where: { id: apiKey.id },
        data: { lastUsedAt: new Date() },
      });
      
      logger.info('API key validated', { apiKeyId: apiKey.id });
      return true;
    }

    return false;
  }
}