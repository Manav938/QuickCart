import { Link } from 'react-router-dom';
import { CartItem } from './CartItem.jsx';
import { PriceSummary } from './PriceSummary.jsx';
import { useCart } from '../context/CartContext.jsx';

export function CartDrawer({ open, onClose }) {
  const { cart } = useCart();
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50">
      <button type="button" className="absolute inset-0 bg-ink/30" aria-label="Close cart" onClick={onClose} />
      <aside className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-paper shadow-soft">
        <header className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="font-serif text-2xl">Basket</h2>
          <button type="button" className="btn-quiet" onClick={onClose}>Close</button>
        </header>
        <div className="flex-1 overflow-y-auto px-5">
          {cart.items.length === 0 ? (
            <p className="py-10 text-sm text-muted">Nothing here yet. The market is still open.</p>
          ) : (
            cart.items.map((item) => <CartItem key={item.product._id} item={item} />)
          )}
        </div>
        <footer className="border-t border-line p-5">
          <PriceSummary subtotal={cart.subtotal} deliveryFee={cart.deliveryFee} />
          <Link to="/cart" onClick={onClose} className="btn-primary mt-4 w-full">Review cart</Link>
        </footer>
      </aside>
    </div>
  );
}
