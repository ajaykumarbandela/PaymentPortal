import { Router } from 'express';
import { PayoutController } from '../controllers/payout.controller';

const router = Router();
const payoutController = new PayoutController();

router.get('/payouts', payoutController.listPayouts);
router.get('/payouts/:id', payoutController.getPayoutById);
router.post('/payouts', payoutController.createPayout);
router.post('/payouts/bulk', payoutController.createBulkPayouts);
router.patch('/payouts/:id', payoutController.updatePayout);
router.post('/payouts/:id/cancel', payoutController.cancelPayout);
router.post('/payouts/:id/process', payoutController.processPayout);

export default router;