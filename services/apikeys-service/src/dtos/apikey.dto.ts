import { z } from 'zod';

// Query parameters for listing API keys
export const GetApiKeysQuerySchema = z.object({
  page: z.number().min(1).default(1),
  limit: z.number().min(1).max(100).default(20),
  status: z.enum(['active', 'inactive', 'revoked']).optional(),
  name: z.string().optional(),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});

// Request body for creating an API key
export const CreateApiKeySchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  expiresAt: z.date().optional(),
  permissions: z.array(z.string()).optional(),
});

// Request body for updating an API key
export const UpdateApiKeySchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
  status: z.enum(['active', 'inactive', 'revoked']).optional(),
  permissions: z.array(z.string()).optional(),
});

// Response structure for an API key
export const ApiKeyResponseSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  keyPrefix: z.string(),
  lastUsedAt: z.date().nullable(),
  expiresAt: z.date().nullable(),
  status: z.enum(['active', 'inactive', 'revoked']),
  permissions: z.array(z.string()),
  createdAt: z.date(),
  updatedAt: z.date(),
});

// Types inferred from schemas
export type GetApiKeysQuery = z.infer<typeof GetApiKeysQuerySchema>;
export type CreateApiKeyRequest = z.infer<typeof CreateApiKeySchema>;
export type UpdateApiKeyRequest = z.infer<typeof UpdateApiKeySchema>;
export type ApiKeyResponse = z.infer<typeof ApiKeyResponseSchema>;