import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="mt-16 border-t border-line bg-forest text-paper">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 md:grid-cols-4">
        <div className="md:col-span-2">
          <p className="font-serif text-3xl">QuickCart</p>
          <p className="mt-1 text-xs uppercase tracking-[0.18em] text-paper/60">Shop smarter. Spend better.</p>
          <p className="mt-3 max-w-sm text-sm leading-6 text-paper/75">
            An independent neighborhood grocery counter built around clear unit prices, budget-first basket planning, and live local inventory.
          </p>
        </div>
        <div className="space-y-2 text-sm">
          <p className="text-xs uppercase tracking-[0.16em] text-paper/50">Market</p>
          <Link to="/shop" className="block hover:underline">Shop all</Link>
          <Link to="/smart-basket" className="block hover:underline">Smart Basket</Link>
          <Link to="/lists" className="block hover:underline">Shopping lists</Link>
          <Link to="/wishlist" className="block hover:underline">Wishlist</Link>
        </div>
        <div className="space-y-2 text-sm">
          <p className="text-xs uppercase tracking-[0.16em] text-paper/50">Account</p>
          <Link to="/account" className="block hover:underline">Your account</Link>
          <Link to="/account/orders" className="block hover:underline">Orders</Link>
          <Link to="/account/addresses" className="block hover:underline">Addresses</Link>
          <Link to="/cart" className="block hover:underline">Cart</Link>
        </div>
      </div>
      <div className="border-t border-white/10 px-4 py-4 text-center text-xs text-paper/55">
        QuickCart Local Store · Free delivery above ₹500 · Prices and stock verified on the local MongoDB catalog.
      </div>
    </footer>
  );
}
