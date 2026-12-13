import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  createPaymentSession,
  getPaymentConfig,
  verifyPaymentAndCreateOrder,
} from '../controllers/paymentController.js';

const router = Router();

router.get('/config', getPaymentConfig);
router.post('/create-session', requireAuth, createPaymentSession);
router.post('/verify', requireAuth, verifyPaymentAndCreateOrder);

export default router;
