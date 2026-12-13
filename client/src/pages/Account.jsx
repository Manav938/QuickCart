import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getAddresses, getBudgetSummary, getLists } from '../api/accountApi.js';
import { getMyOrders } from '../api/ordersApi.js';
import { LoadingState } from '../components/LoadingState.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useWishlist } from '../context/WishlistContext.jsx';
import { formatINR } from '../utils/currency.js';

export default function Account() {
  const { user } = useAuth();
  const { cart } = useCart();
  const { items: wishlist } = useWishlist();
  const [orders, setOrders] = useState([]);
  const [lists, setLists] = useState([]);
  const [addresses, setAddresses] = useState([]);
  const [budgetSummary, setBudgetSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getMyOrders(), getLists(), getAddresses(), getBudgetSummary().catch(() => null)])
      .then(([ord, lst, addr, bud]) => {
        setOrders(ord.orders || []);
        setLists(lst.lists || []);
        setAddresses(addr.addresses || []);
        setBudgetSummary(bud?.summary || null);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingState label="Loading account overview…" />;

  const latestOrder = orders[0];
  const spendPct =
    budgetSummary?.monthlyBudget > 0
      ? Math.min(100, Math.round((budgetSummary.spentThisMonth / budgetSummary.monthlyBudget) * 100))
      : 0;

  return (
    <div className="space-y-6">
      <div>
        <p className="kicker">Account</p>
        <h1 className="font-serif text-4xl">Welcome back, {user.name.split(' ')[0]}</h1>
        <p className="mt-1 text-sm text-muted">
          Monthly grocery budget target: <strong className="text-ink">{formatINR(user.monthlyBudget || 0)}</strong>
        </p>
      </div>

      {budgetSummary && (
        <section className="panel p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <p className="kicker">Spend ledger · {budgetSummary.monthLabel}</p>
              <h2 className="mt-1 font-serif text-3xl">
                {formatINR(budgetSummary.spentThisMonth)} spent
              </h2>
            </div>
            <div className="text-right text-xs text-muted">
              {budgetSummary.monthlyBudget > 0 ? (
                <span className={budgetSummary.overBudget ? 'font-medium text-terracotta' : 'font-medium text-forest'}>
                  {budgetSummary.overBudget
                    ? `${formatINR(budgetSummary.spentThisMonth - budgetSummary.monthlyBudget)} over budget`
                    : `${formatINR(budgetSummary.remainingBudget)} left of ${formatINR(budgetSummary.monthlyBudget)}`}
                </span>
              ) : (
                <Link to="/account/profile" className="underline">Set a monthly budget</Link>
              )}
            </div>
          </div>
          {budgetSummary.monthlyBudget > 0 && (
            <div className="mt-3 h-2 bg-paper">
              <div
                className={`h-2 transition-all ${budgetSummary.overBudget ? 'bg-terracotta' : 'bg-forest'}`}
                style={{ width: `${spendPct}%` }}
              />
            </div>
          )}
          {budgetSummary.categorySpend?.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3 text-xs">
              {budgetSummary.categorySpend.slice(0, 5).map((cat) => (
                <span key={cat.category} className="border border-line bg-paper px-2.5 py-1">
                  {cat.category}: <strong>{formatINR(cat.amount)}</strong>
                </span>
              ))}
            </div>
          )}
        </section>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link to="/account/orders" className="panel p-4 transition hover:border-sage">
          <p className="text-xs uppercase tracking-wide text-sage">Orders</p>
          <p className="mt-2 font-serif text-3xl">{orders.length}</p>
          <p className="mt-1 text-xs text-muted">Order history & tracking</p>
        </Link>
        <Link to="/account/wishlist" className="panel p-4 transition hover:border-sage">
          <p className="text-xs uppercase tracking-wide text-sage">Wishlist</p>
          <p className="mt-2 font-serif text-3xl">{wishlist.length}</p>
          <p className="mt-1 text-xs text-muted">Saved groceries</p>
        </Link>
        <Link to="/account/lists" className="panel p-4 transition hover:border-sage">
          <p className="text-xs uppercase tracking-wide text-sage">Lists</p>
          <p className="mt-2 font-serif text-3xl">{lists.length}</p>
          <p className="mt-1 text-xs text-muted">Reusable checklists</p>
        </Link>
        <Link to="/account/addresses" className="panel p-4 transition hover:border-sage">
          <p className="text-xs uppercase tracking-wide text-sage">Addresses</p>
          <p className="mt-2 font-serif text-3xl">{addresses.length}</p>
          <p className="mt-1 text-xs text-muted">Saved delivery locations</p>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="panel p-5">
          <h2 className="font-serif text-2xl">Current basket</h2>
          <p className="mt-2 text-sm text-muted">
            {cart.itemCount > 0
              ? `${cart.itemCount} items totaling ${formatINR(cart.subtotal)}`
              : 'Your cart is currently empty.'}
          </p>
          <div className="mt-4 flex gap-3">
            <Link to="/cart" className="btn-line text-xs">
              Open cart
            </Link>
            <Link to="/smart-basket" className="btn-primary text-xs">
              Plan a Smart Basket
            </Link>
          </div>
        </section>

        <section className="panel p-5">
          <h2 className="font-serif text-2xl">Recent order</h2>
          {latestOrder ? (
            <>
              <p className="mt-2 text-sm">
                <strong>{latestOrder.orderNumber}</strong> · {latestOrder.status}
              </p>
              <p className="mt-1 text-xs text-muted">
                {new Date(latestOrder.createdAt).toLocaleDateString()} · {formatINR(latestOrder.totalAmount)}
              </p>
              <Link to={`/orders/${latestOrder._id}`} className="btn-line mt-4 text-xs">
                Track order
              </Link>
            </>
          ) : (
            <>
              <p className="mt-2 text-sm text-muted">You have not placed an order yet.</p>
              <Link to="/shop" className="btn-line mt-4 text-xs">
                Explore products
              </Link>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
