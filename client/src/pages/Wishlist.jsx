import { ShoppingBasket, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/EmptyState.jsx';
import { LoadingState } from '../components/LoadingState.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useWishlist } from '../context/WishlistContext.jsx';
import { formatINR } from '../utils/currency.js';

export default function Wishlist() {
  const { items, loading, toggle } = useWishlist();
  const { add, addBatch, busyId } = useCart();

  async function moveToCart(product) {
    await add(product, 1);
    await toggle(product._id);
  }

  async function moveAllToCart() {
    const inStock = items.filter((p) => p.stock > 0);
    if (!inStock.length) return;
    await addBatch(
      inStock.map((p) => ({ productId: p._id, quantity: 1 })),
      'merge',
      'Wishlist items'
    );
  }

  if (loading) return <LoadingState cards={4} label="Loading wishlist…" />;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="kicker">Saved</p>
          <h1 className="font-serif text-4xl">Wishlist</h1>
        </div>
        {items.length > 0 && (
          <button type="button" className="btn-line text-xs" onClick={moveAllToCart}>
            <ShoppingBasket size={14} /> Add all in-stock to cart
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="Nothing saved yet"
          text="Tap the heart icon on any grocery item to keep it in your MongoDB-persisted wishlist."
          action="Browse the shop"
          to="/shop"
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((product) => {
            const out = product.stock <= 0;
            return (
              <article key={product._id} className="panel flex gap-4 p-4">
                <Link to={`/product/${product._id}`} className="h-28 w-24 shrink-0 bg-paper">
                  <img src={product.image} alt={product.name} className="h-full w-full object-cover" />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <p className="text-[11px] uppercase tracking-wide text-sage">{product.brand}</p>
                  <Link to={`/product/${product._id}`} className="truncate font-medium hover:underline">
                    {product.name}
                  </Link>
                  <p className="text-xs text-muted">
                    {product.unit}
                    {product.unitPriceLabel ? ` · ${product.unitPriceLabel}` : ''}
                  </p>
                  <p className="mt-1 font-medium">{formatINR(product.price)}</p>
                  <div className="mt-auto flex flex-wrap items-center gap-2 pt-3">
                    <button
                      type="button"
                      className="btn-primary px-3 py-1.5 text-xs"
                      disabled={out || busyId === product._id}
                      onClick={() => moveToCart(product)}
                    >
                      {out ? 'Sold out' : 'Move to cart'}
                    </button>
                    <button
                      type="button"
                      className="btn-quiet text-xs text-terracotta"
                      onClick={() => toggle(product._id)}
                    >
                      <Trash2 size={13} /> Remove
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
