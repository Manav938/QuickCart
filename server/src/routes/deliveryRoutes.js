import { Router } from 'express';
import {
  acceptDeliveryOrder,
  checkDeliveryAvailability,
  createServiceArea,
  deleteServiceArea,
  getDeliveryDashboard,
  getDeliveryEarnings,
  getDeliveryNotifications,
  getDeliveryOrderById,
  listDeliveryOrders,
  listServiceAreas,
  rejectDeliveryOrder,
  toggleAvailability,
  updateDeliveryStatus,
} from '../controllers/deliveryController.js';
import { requireAdmin, requireAuth, requireDelivery } from '../middleware/auth.js';
import { validateObjectIdParam } from '../middleware/validate.js';

const router = Router();

router.get('/check', checkDeliveryAvailability);
router.get('/areas', listServiceAreas);
router.post('/areas', requireAuth, requireAdmin, createServiceArea);
router.delete('/areas/:id', requireAuth, requireAdmin, validateObjectIdParam('id'), deleteServiceArea);

router.use(requireAuth, requireDelivery);
router.get('/dashboard', getDeliveryDashboard);
router.patch('/availability', toggleAvailability);
router.get('/earnings', getDeliveryEarnings);
router.get('/notifications', getDeliveryNotifications);
router.get('/orders', listDeliveryOrders);
router.get('/orders/:id', validateObjectIdParam('id'), getDeliveryOrderById);
router.post('/orders/:id/accept', validateObjectIdParam('id'), acceptDeliveryOrder);
router.post('/orders/:id/reject', validateObjectIdParam('id'), rejectDeliveryOrder);
router.patch('/orders/:id/status', validateObjectIdParam('id'), updateDeliveryStatus);

export default router;
