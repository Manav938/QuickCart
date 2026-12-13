import { Router } from 'express';
import {
  adminLogin,
  getAdminStats,
  listAdminOrders,
  updateOrderStatus,
  getInventory,
  updateInventoryStock,
  listCustomers,
  getCustomerById,
  updateCustomerStatus,
  listDeliveryPartners,
  createDeliveryPartner,
  assignDeliveryPartner,
  listAllReviews,
  deleteProductReview,
  getAdminNotifications,
  getAdminSettings,
  updateAdminSettings,
  uploadAdminImage,
} from '../controllers/adminController.js';
import {
  listAdminCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from '../controllers/productController.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { validateObjectIdParam } from '../middleware/validate.js';

const router = Router();

router.post('/login', adminLogin);

router.use(requireAuth, requireAdmin);
router.get('/stats', getAdminStats);
router.get('/orders', listAdminOrders);
router.patch('/orders/:id/status', validateObjectIdParam('id'), updateOrderStatus);
router.patch('/orders/:id/assign', validateObjectIdParam('id'), assignDeliveryPartner);
router.get('/inventory', getInventory);
router.patch('/inventory/:id', validateObjectIdParam('id'), updateInventoryStock);
router.get('/customers', listCustomers);
router.get('/customers/:id', validateObjectIdParam('id'), getCustomerById);
router.patch('/customers/:id', validateObjectIdParam('id'), updateCustomerStatus);
router.get('/delivery-partners', listDeliveryPartners);
router.post('/delivery-partners', createDeliveryPartner);
router.get('/categories', listAdminCategories);
router.post('/categories', createCategory);
router.put('/categories/:id', validateObjectIdParam('id'), updateCategory);
router.delete('/categories/:id', validateObjectIdParam('id'), deleteCategory);
router.get('/reviews', listAllReviews);
router.delete(
  '/reviews/:productId/:reviewId',
  validateObjectIdParam('productId'),
  validateObjectIdParam('reviewId'),
  deleteProductReview
);
router.get('/notifications', getAdminNotifications);
router.get('/settings', getAdminSettings);
router.put('/settings', updateAdminSettings);
router.post('/upload', uploadAdminImage);

export default router;
