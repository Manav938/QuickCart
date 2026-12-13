import { Router } from 'express';
import {
  listProducts,
  getProductById,
  addProductReview,
  createProduct,
  updateProduct,
  deleteProduct,
  getRecommendations,
} from '../controllers/productController.js';
import { optionalAuth, requireAuth, requireAdmin } from '../middleware/auth.js';
import { validateObjectIdParam } from '../middleware/validate.js';

const router = Router();

router.get('/', optionalAuth, listProducts);
router.get('/recommendations/suggested', getRecommendations);
router.get('/:id', optionalAuth, validateObjectIdParam('id'), getProductById);
router.post('/:id/reviews', requireAuth, validateObjectIdParam('id'), addProductReview);

router.post('/', requireAuth, requireAdmin, createProduct);
router.put('/:id', requireAuth, requireAdmin, validateObjectIdParam('id'), updateProduct);
router.delete('/:id', requireAuth, requireAdmin, validateObjectIdParam('id'), deleteProduct);

export default router;
