import { Router } from 'express';
import { SettlementController } from '../controllers/settlement.controller';

const router = Router();
const settlementController = new SettlementController();

router.get('/settlements', settlementController.listSettlements);
router.get('/settlements/:id', settlementController.getSettlementById);
router.post('/settlements/reconcile', settlementController.reconcileSettlements);
router.get('/settlements/export', settlementController.exportSettlements);

export default router;