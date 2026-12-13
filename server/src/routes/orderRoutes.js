import { Router } from 'express';
import { createOrder, getMyOrders, getOrderById, cancelOrder } from '../controllers/orderController.js';
import { listAdminOrders, updateOrderStatus } from '../controllers/adminController.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { validateObjectIdParam } from '../middleware/validate.js';

const router = Router();

router.post('/', requireAuth, createOrder);
router.get('/my', requireAuth, getMyOrders);
router.get('/', requireAuth, requireAdmin, listAdminOrders);
router.get('/:id', requireAuth, getOrderById);
router.post('/:id/cancel', requireAuth, validateObjectIdParam('id'), cancelOrder);
router.patch('/:id/status', requireAuth, requireAdmin, validateObjectIdParam('id'), updateOrderStatus);

export default router;
