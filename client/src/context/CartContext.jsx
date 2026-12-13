import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as accountApi from '../api/accountApi.js';
import { useAuth } from './AuthContext.jsx';
import { useNotify } from './NotificationContext.jsx';

const EMPTY = {
  items: [],
  subtotal: 0,
  productDiscount: 0,
  itemCount: 0,
  deliveryFee: 0,
  freeDeliveryThreshold: 500,
  amountUntilFreeDelivery: 500,
};

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const notify = useNotify();
  const navigate = useNavigate();
  const [cart, setCart] = useState(EMPTY);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const refresh = useCallback(async () => {
    if (!user) {
      setCart(EMPTY);
      return EMPTY;
    }
    setLoading(true);
    try {
      const data = await accountApi.getCart();
      setCart(data.cart);
      return data.cart;
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (authLoading) return;
    refresh().catch((err) => notify(err.message, 'error'));
  }, [authLoading, refresh, notify]);

  const requireUser = useCallback(() => {
    if (user) return true;
    notify('Sign in to save your cart in MongoDB.', 'error');
    navigate('/login', { state: { from: '/cart' } });
    return false;
  }, [user, navigate, notify]);

  const value = useMemo(
    () => ({
      cart,
      loading,
      busyId,
      refresh,
      async setQuantity(product, quantity) {
        if (!requireUser()) return;
        const productId = product._id || product;
        setBusyId(productId);
        try {
          const data = await accountApi.setCartItem(productId, quantity);
          setCart(data.cart);
          if (quantity > 0) notify('Cart updated.');
        } catch (err) {
          notify(err.message, 'error');
        } finally {
          setBusyId(null);
        }
      },
      async add(product, quantity = 1) {
        if (!requireUser()) return;
        const existing = cart.items.find((item) => item.product._id === product._id);
        const nextQty = (existing?.quantity || 0) + quantity;
        setBusyId(product._id);
        try {
          const data = await accountApi.setCartItem(product._id, nextQty);
          setCart(data.cart);
          notify(`${product.name} added to cart.`);
        } catch (err) {
          notify(err.message, 'error');
        } finally {
          setBusyId(null);
        }
      },
      async addBatch(items, mode = 'merge', label = 'Items') {
        if (!requireUser()) return false;
        setLoading(true);
        try {
          const data = await accountApi.batchAddCart(items, mode);
          setCart(data.cart);
          if (data.skipped?.length) {
            notify(`${label} added (${data.skipped.length} unavailable item(s) skipped).`);
          } else {
            notify(`${label} added to cart.`);
          }
          return true;
        } catch (err) {
          notify(err.message, 'error');
          return false;
        } finally {
          setLoading(false);
        }
      },
      async remove(productId) {
        setBusyId(productId);
        try {
          const data = await accountApi.removeCartItem(productId);
          setCart(data.cart);
        } catch (err) {
          notify(err.message, 'error');
        } finally {
          setBusyId(null);
        }
      },
      async clear() {
        try {
          const data = await accountApi.clearCart();
          setCart(data.cart);
        } catch (err) {
          notify(err.message, 'error');
        }
      },
      quantityOf(productId) {
        return cart.items.find((item) => item.product._id === productId)?.quantity || 0;
      },
    }),
    [cart, loading, busyId, refresh, requireUser, notify]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
