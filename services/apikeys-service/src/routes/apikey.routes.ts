import { Router } from 'express';
import { ApiKeyController } from '../controllers/apikey.controller';

const router = Router();
const apiKeyController = new ApiKeyController();

router.get('/apikeys', apiKeyController.listApiKeys);
router.get('/apikeys/:id', apiKeyController.getApiKeyById);
router.post('/apikeys', apiKeyController.createApiKey);
router.patch('/apikeys/:id', apiKeyController.updateApiKey);
router.post('/apikeys/:id/revoke', apiKeyController.revokeApiKey);
router.delete('/apikeys/:id', apiKeyController.deleteApiKey);

export default router;