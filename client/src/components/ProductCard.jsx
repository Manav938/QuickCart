import { useState } from 'react';
import { Heart, Minus, Package, Plus, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext.jsx';
import { useWishlist } from '../context/WishlistContext.jsx';
import { formatINR } from '../utils/currency.js';

export function ProductCard({ product, wished: wishedProp, onWish }) {
  const { add, setQuantity, quantityOf, busyId } = useCart();
  const { wishedIds, toggle } = useWishlist();
  const [imgFailed, setImgFailed] = useState(false);

  const out = product.stock <= 0;
  const qtyInCart = quantityOf(product._id);
  const wished = wishedProp !== undefined ? wishedProp : wishedIds.has(product._id);
  const busy = busyId === product._id;

  async function handleWish(event) {
    event.preventDefault();
    event.stopPropagation();
    if (onWish) {
      await onWish(product._id);
    } else {
      await toggle(product._id);
    }
  }

  return (
    <article className="panel group flex h-full flex-col transition hover:border-sage/70">
      <Link to={`/product/${product._id}`} className="relative block aspect-[4/5] overflow-hidden bg-paper">
        {!imgFailed && product.image ? (
          <img
            src={product.image}
            alt={product.name}
            loading="lazy"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted">
            <Package size={28} strokeWidth={1.5} />
            <span className="text-xs">{product.category}</span>
          </div>
        )}
        {product.discountPercent > 0 && (
          <span className="absolute left-2 top-2 bg-terracotta px-2 py-1 text-[11px] font-medium text-paper">
            {product.discountPercent}% off
          </span>
        )}
        <button
          type="button"
          onClick={handleWish}
          aria-label={wished ? 'Remove from wishlist' : 'Save to wishlist'}
          className="absolute right-2 top-2 border border-line/60 bg-card/95 p-2 text-forest transition hover:border-sage"
        >
          <Heart size={15} fill={wished ? '#C76A4A' : 'none'} color={wished ? '#C76A4A' : '#283C2C'} />
        </button>
      </Link>
      <div className="flex flex-1 flex-col p-3.5">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-[11px] uppercase tracking-wide text-sage">{product.brand}</p>
          {product.rating > 0 && (
            <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-muted">
              <Star size={11} className="fill-terracotta text-terracotta" />
              {product.rating.toFixed(1)}
            </span>
          )}
        </div>
        <Link to={`/product/${product._id}`} className="mt-1 font-medium leading-snug hover:underline">
          {product.name}
        </Link>
        <p className="mt-1 text-xs text-muted">
          {product.unit}
          {product.unitPriceLabel ? ` · ${product.unitPriceLabel}` : ''}
        </p>
        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <div>
            <p className="font-medium">{formatINR(product.price)}</p>
            {product.mrp > product.price && (
              <p className="text-xs text-muted line-through">{formatINR(product.mrp)}</p>
            )}
          </div>
          {qtyInCart > 0 && !out ? (
            <div className="inline-flex items-center border border-forest bg-forest text-paper">
              <button
                type="button"
                className="px-2 py-1.5 hover:bg-[#1e3023] disabled:opacity-50"
                disabled={busy}
                aria-label={`Decrease ${product.name} quantity`}
                onClick={() => setQuantity(product, qtyInCart - 1)}
              >
                <Minus size={13} />
              </button>
              <span className="min-w-[1.5rem] text-center text-xs font-medium">{qtyInCart}</span>
              <button
                type="button"
                className="px-2 py-1.5 hover:bg-[#1e3023] disabled:opacity-50"
                disabled={busy || qtyInCart >= product.stock}
                aria-label={`Increase ${product.name} quantity`}
                onClick={() => setQuantity(product, qtyInCart + 1)}
              >
                <Plus size={13} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn-primary px-3 py-2 text-xs"
              disabled={out || busy}
              onClick={() => add(product, 1)}
            >
              {out ? 'Sold out' : 'Add'}
            </button>
          )}
        </div>
        {product.stock > 0 && product.stock <= 5 && (
          <p className="mt-2 text-xs text-terracotta">Only {product.stock} left</p>
        )}
      </div>
    </article>
  );
}
