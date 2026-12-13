import { Link } from 'react-router-dom';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { formatINR } from '../utils/currency.js';
import { useCart } from '../context/CartContext.jsx';

export function CartItem({ item }) {
  const { setQuantity, remove, busyId } = useCart();
  const product = item.product;
  const busy = busyId === product._id;

  return (
    <article className="flex gap-4 border-b border-line py-4 last:border-0">
      <Link to={`/product/${product._id}`} className="h-24 w-20 shrink-0 bg-paper">
        <img src={product.image} alt="" className="h-full w-full object-cover" />
      </Link>
      <div className="min-w-0 flex-1">
        <p className="text-xs uppercase tracking-wide text-sage">{product.brand}</p>
        <Link to={`/product/${product._id}`} className="font-medium hover:underline">{product.name}</Link>
        <p className="text-sm text-muted">{product.unit}{product.unitPriceLabel ? ` · ${product.unitPriceLabel}` : ''}</p>
        <p className="mt-1 text-sm">{formatINR(item.lineTotal)}</p>
        <div className="mt-3 flex items-center gap-2">
          <button type="button" className="btn-line px-2 py-1" disabled={busy} aria-label="Decrease quantity" onClick={() => setQuantity(product, item.quantity - 1)}>
            <Minus size={14} />
          </button>
          <span className="w-6 text-center text-sm">{item.quantity}</span>
          <button type="button" className="btn-line px-2 py-1" disabled={busy || item.quantity >= product.stock} aria-label="Increase quantity" onClick={() => setQuantity(product, item.quantity + 1)}>
            <Plus size={14} />
          </button>
          <button type="button" className="btn-quiet ml-auto" disabled={busy} onClick={() => remove(product._id)}>
            <Trash2 size={15} /> Remove
          </button>
        </div>
      </div>
    </article>
  );
}
