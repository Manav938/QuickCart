import { Router } from 'express';
import {
  listActiveCoupons,
  validateCoupon,
  listAllCoupons,
  createCoupon,
  updateCoupon,
  deleteCoupon,
} from '../controllers/couponController.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { validateObjectIdParam } from '../middleware/validate.js';

const router = Router();

router.get('/active', listActiveCoupons);
router.post('/validate', validateCoupon);

router.get('/', requireAuth, requireAdmin, listAllCoupons);
router.post('/', requireAuth, requireAdmin, createCoupon);
router.put('/:id', requireAuth, requireAdmin, validateObjectIdParam('id'), updateCoupon);
router.delete('/:id', requireAuth, requireAdmin, validateObjectIdParam('id'), deleteCoupon);

export default router;
