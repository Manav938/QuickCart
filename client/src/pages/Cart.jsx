import { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Tag, Wallet, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getBudgetSummary } from '../api/accountApi.js';
import { listActiveCoupons, validateCoupon } from '../api/ordersApi.js';
import { listProducts } from '../api/productsApi.js';
import { CartItem } from '../components/CartItem.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { LoadingState } from '../components/LoadingState.jsx';
import { PriceSummary } from '../components/PriceSummary.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useNotify } from '../context/NotificationContext.jsx';
import { readCoupon, writeCoupon } from '../utils/coupon.js';
import { formatINR } from '../utils/currency.js';

export default function Cart() {
  const { user } = useAuth();
  const { cart, loading, clear, setQuantity, remove } = useCart();
  const notify = useNotify();

  const saved = readCoupon();
  const [couponCode, setCouponCode] = useState(saved?.code || '');
  const [couponDiscount, setCouponDiscount] = useState(saved?.discount || 0);
  const [appliedCode, setAppliedCode] = useState(saved?.code || '');
  const [availableCoupons, setAvailableCoupons] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [budgetSummary, setBudgetSummary] = useState(null);
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    listActiveCoupons()
      .then((data) => setAvailableCoupons(data.coupons || []))
      .catch(() => {});
    listProducts({ limit: 100, inStock: 'true' })
      .then((data) => setCatalog(data.products || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) {
      setBudgetSummary(null);
      return;
    }
    getBudgetSummary()
      .then((data) => setBudgetSummary(data.summary))
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!appliedCode || cart.subtotal <= 0) return;
    validateCoupon(appliedCode, cart.subtotal)
      .then((data) => {
        setCouponDiscount(data.discountAmount || 0);
        writeCoupon({ code: data.coupon.code, discount: data.discountAmount });
      })
      .catch(() => {
        setCouponDiscount(0);
        setAppliedCode('');
        writeCoupon(null);
      });
  }, [cart.subtotal, appliedCode]);

  const valueSwaps = useMemo(() => {
    if (!cart.items.length || !catalog.length) return [];
    const inCartIds = new Set(cart.items.map((i) => i.product._id));
    const swaps = [];
    for (const item of cart.items) {
      const p = item.product;
      if (!p.unitPriceValue) continue;
      const isWeight = ['g', 'kg'].includes(p.unitMeasure);
      const isVolume = ['ml', 'l'].includes(p.unitMeasure);
      const better = catalog
        .filter((cand) => {
          if (inCartIds.has(cand._id) || cand.category !== p.category || !cand.unitPriceValue) return false;
          const sameFamily =
            (isWeight && ['g', 'kg'].includes(cand.unitMeasure)) ||
            (isVolume && ['ml', 'l'].includes(cand.unitMeasure)) ||
            cand.unitMeasure === p.unitMeasure;
          return sameFamily && cand.unitPriceValue < p.unitPriceValue * 0.9;
        })
        .sort((a, b) => a.unitPriceValue - b.unitPriceValue)[0];
      if (better) {
        const savingsPct = Math.round(((p.unitPriceValue - better.unitPriceValue) / p.unitPriceValue) * 100);
        swaps.push({ current: p, better, savingsPct });
      }
    }
    return swaps.slice(0, 3);
  }, [cart.items, catalog]);

  async function applySwap(currentProduct, betterProduct) {
    await remove(currentProduct._id);
    await setQuantity(betterProduct, 1);
    notify(`Swapped ${currentProduct.name} for ${betterProduct.name}.`);
  }

  async function applyCoupon(codeToApply) {
    const code = String(codeToApply ?? couponCode).trim().toUpperCase();
    if (!code) return;
    setApplying(true);
    try {
      const data = await validateCoupon(code, cart.subtotal);
      setCouponCode(data.coupon.code);
      setAppliedCode(data.coupon.code);
      setCouponDiscount(data.discountAmount || 0);
      writeCoupon({ code: data.coupon.code, discount: data.discountAmount });
      notify(`Coupon ${data.coupon.code} applied.`);
    } catch (err) {
      setCouponDiscount(0);
      setAppliedCode('');
      writeCoupon(null);
      notify(err.message, 'error');
    } finally {
      setApplying(false);
    }
  }

  function removeCoupon() {
    setCouponCode('');
    setAppliedCode('');
    setCouponDiscount(0);
    writeCoupon(null);
    notify('Coupon removed.');
  }

  const cartNet = Math.max(0, cart.subtotal - couponDiscount);
  const projectedMonthSpend = budgetSummary ? budgetSummary.spentThisMonth + cartNet : null;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="kicker">Basket</p>
          <h1 className="font-serif text-4xl">Cart</h1>
        </div>
        {cart.items.length > 0 && (
          <button type="button" className="btn-quiet text-xs text-terracotta" onClick={clear}>
            Clear cart
          </button>
        )}
      </div>

      {!user && (
        <div className="panel mt-4 p-4 text-sm">
          <p className="text-muted">
            <Link to="/login" className="font-medium text-forest underline">
              Sign in
            </Link>{' '}
            to keep your cart persisted in MongoDB across sessions.
          </p>
        </div>
      )}

      {loading && user && <LoadingState label="Loading your cart…" />}

      {!loading && cart.items.length === 0 && (
        <div className="mt-6">
          <EmptyState
            title="Your cart is empty"
            text="Add groceries from the shop, a shopping list, or build one with Smart Basket."
            action="Explore products"
            to="/shop"
          />
        </div>
      )}

      {cart.items.length > 0 && (
        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="space-y-4">
            {cart.amountUntilFreeDelivery > 0 ? (
              <div className="panel bg-paper px-4 py-3 text-sm">
                Add <strong>{formatINR(cart.amountUntilFreeDelivery)}</strong> more for free delivery (₹15 fee under ₹500).
              </div>
            ) : (
              <div className="panel border-sage/50 bg-paper px-4 py-3 text-sm text-forest">
                Your order qualifies for free neighborhood delivery.
              </div>
            )}

            <section className="panel px-4">
              {cart.items.map((item) => (
                <CartItem key={item.product._id} item={item} />
              ))}
            </section>

            {valueSwaps.length > 0 && (
              <section className="panel bg-paper p-4">
                <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.14em] text-forest">
                  <ArrowLeftRight size={13} /> Better unit-price choices
                </p>
                <div className="mt-3 space-y-2">
                  {valueSwaps.map(({ current, better, savingsPct }) => (
                    <div
                      key={current._id}
                      className="flex flex-wrap items-center justify-between gap-3 border border-line bg-card px-3 py-2.5 text-xs"
                    >
                      <div>
                        <p className="font-medium text-ink">
                          Switch {current.name} ({current.unitPriceLabel}) → {better.name} ({better.unitPriceLabel})
                        </p>
                        <p className="text-muted">
                          {savingsPct}% lower cost per unit · {better.unit} for {formatINR(better.price)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => applySwap(current, better)}
                        className="btn-line px-3 py-1.5 text-xs"
                      >
                        Swap
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>

          <div className="space-y-4">
            {budgetSummary && budgetSummary.monthlyBudget > 0 && (
              <div className="panel bg-paper p-4 text-xs">
                <p className="flex items-center gap-1.5 font-medium text-forest">
                  <Wallet size={14} /> {budgetSummary.monthLabel} Spend Ledger
                </p>
                <p className="mt-1.5 text-muted">
                  Already spent: <strong className="text-ink">{formatINR(budgetSummary.spentThisMonth)}</strong> of{' '}
                  {formatINR(budgetSummary.monthlyBudget)}
                </p>
                <p
                  className={`mt-1 ${
                    projectedMonthSpend > budgetSummary.monthlyBudget ? 'text-terracotta' : 'text-sage'
                  }`}
                >
                  {projectedMonthSpend > budgetSummary.monthlyBudget
                    ? `With this cart (${formatINR(projectedMonthSpend)} total), you'll be ${formatINR(
                        projectedMonthSpend - budgetSummary.monthlyBudget
                      )} over your monthly budget.`
                    : `After this cart, ${formatINR(
                        budgetSummary.monthlyBudget - projectedMonthSpend
                      )} stays left in your monthly budget.`}
                </p>
              </div>
            )}

            <div className="panel p-4">
              <p className="flex items-center gap-1.5 text-sm font-medium">
                <Tag size={14} className="text-sage" /> Apply a coupon
              </p>
              <div className="mt-2.5 flex gap-2">
                <input
                  className="field uppercase"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="Enter code"
                />
                <button
                  type="button"
                  className="btn-line shrink-0 text-xs"
                  disabled={applying}
                  onClick={() => applyCoupon()}
                >
                  {applying ? 'Checking…' : 'Apply'}
                </button>
              </div>
              {appliedCode && (
                <div className="mt-2.5 flex items-center justify-between border border-sage/40 bg-paper px-3 py-1.5 text-xs text-forest">
                  <span>
                    Applied: <strong>{appliedCode}</strong> (−{formatINR(couponDiscount)})
                  </span>
                  <button type="button" onClick={removeCoupon} aria-label="Remove coupon">
                    <X size={13} />
                  </button>
                </div>
              )}
              {availableCoupons.length > 0 && (
                <div className="mt-3 space-y-1.5 border-t border-line pt-3">
                  <p className="text-[11px] uppercase tracking-wide text-muted">Available codes</p>
                  {availableCoupons.map((c) => (
                    <button
                      type="button"
                      key={c._id || c.code}
                      onClick={() => applyCoupon(c.code)}
                      className="flex w-full items-center justify-between border border-line bg-paper px-2.5 py-1.5 text-left text-xs hover:border-sage"
                    >
                      <span>
                        <strong className="text-forest">{c.code}</strong>
                        {c.description ? ` · ${c.description}` : ''}
                      </span>
                      <span className="shrink-0 text-sage">Apply</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <PriceSummary
              subtotal={cart.subtotal}
              productDiscount={cart.productDiscount}
              couponDiscount={couponDiscount}
              budget={user?.monthlyBudget}
            />
            <Link to="/checkout" className="btn-primary w-full">
              Proceed to checkout
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
