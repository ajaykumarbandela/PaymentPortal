import { Router } from 'express';
import { DisputeController } from '../controllers/dispute.controller';

const router = Router();
const disputeController = new DisputeController();

router.get('/disputes', disputeController.listDisputes);
router.get('/disputes/:id', disputeController.getDisputeById);
router.post('/disputes', disputeController.createDispute);
router.patch('/disputes/:id', disputeController.updateDispute);
router.post('/disputes/:id/respond', disputeController.submitDisputeResponse);
router.post('/disputes/:id/evidence', disputeController.uploadEvidence);

export default router;