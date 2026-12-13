import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  updateProfile,
  getCart,
  upsertCartItem,
  removeCartItem,
  clearCart,
  batchAddCartItems,
  getAddresses,
  addAddress,
  updateAddress,
  deleteAddress,
  getWishlist,
  toggleWishlist,
  removeWishlistItem,
  getShoppingLists,
  createShoppingList,
  updateShoppingList,
  duplicateShoppingList,
  deleteShoppingList,
  addShoppingListItem,
  updateShoppingListItem,
  removeShoppingListItem,
  getSavedBaskets,
  saveBasket,
  deleteSavedBasket,
  getBudgetSummary,
} from '../controllers/accountController.js';

const router = Router();
router.use(requireAuth);

router.get('/budget-summary', getBudgetSummary);
router.put('/profile', updateProfile);

router.get('/cart', getCart);
router.put('/cart/items', upsertCartItem);
router.post('/cart/batch', batchAddCartItems);
router.delete('/cart/items/:productId', removeCartItem);
router.delete('/cart', clearCart);

router.get('/addresses', getAddresses);
router.post('/addresses', addAddress);
router.put('/addresses/:addressId', updateAddress);
router.delete('/addresses/:addressId', deleteAddress);

router.get('/wishlist', getWishlist);
router.post('/wishlist/:productId', toggleWishlist);
router.delete('/wishlist/:productId', removeWishlistItem);

router.get('/lists', getShoppingLists);
router.post('/lists', createShoppingList);
router.put('/lists/:listId', updateShoppingList);
router.post('/lists/:listId/duplicate', duplicateShoppingList);
router.delete('/lists/:listId', deleteShoppingList);
router.post('/lists/:listId/items', addShoppingListItem);
router.patch('/lists/:listId/items/:itemId', updateShoppingListItem);
router.delete('/lists/:listId/items/:itemId', removeShoppingListItem);

router.get('/baskets', getSavedBaskets);
router.post('/baskets', saveBasket);
router.delete('/baskets/:basketId', deleteSavedBasket);

export default router;
