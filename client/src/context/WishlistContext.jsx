import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as accountApi from '../api/accountApi.js';
import { useAuth } from './AuthContext.jsx';
import { useNotify } from './NotificationContext.jsx';

const WishlistContext = createContext(null);

export function WishlistProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const notify = useNotify();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!user) {
      setItems([]);
      return [];
    }
    setLoading(true);
    try {
      const data = await accountApi.getWishlist();
      const next = data.wishlist || [];
      setItems(next);
      return next;
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (authLoading) return;
    refresh().catch(() => {});
  }, [authLoading, refresh]);

  const wishedIds = useMemo(() => new Set(items.map((p) => p._id)), [items]);

  const toggle = useCallback(
    async (productId) => {
      if (!user) {
        notify('Sign in to keep a wishlist.', 'error');
        navigate('/login', { state: { from: '/wishlist' } });
        return null;
      }
      const data = await accountApi.toggleWishlist(productId);
      setItems(data.wishlist || []);
      notify(data.added ? 'Saved to wishlist.' : 'Removed from wishlist.');
      return data;
    },
    [user, navigate, notify]
  );

  const value = useMemo(
    () => ({
      items,
      wishedIds,
      loading,
      refresh,
      toggle,
    }),
    [items, wishedIds, loading, refresh, toggle]
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used within WishlistProvider');
  return ctx;
}
