import { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Bookmark, Minus, Plus, RefreshCw, ShoppingBasket, Trash2 } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { deleteBasket, getBaskets, saveBasket } from '../api/accountApi.js';
import { generateSmartBasket } from '../api/ordersApi.js';
import { getCategories, listProducts } from '../api/productsApi.js';
import { ErrorState } from '../components/ErrorState.jsx';
import { LoadingState } from '../components/LoadingState.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useNotify } from '../context/NotificationContext.jsx';
import { formatINR } from '../utils/currency.js';

const BUDGET_PRESETS = [300, 500, 800, 1200, 2000];

export default function SmartBasket() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addBatch } = useCart();
  const notify = useNotify();
  const preset = location.state || {};

  const [categories, setCategories] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [savedBaskets, setSavedBaskets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [budget, setBudget] = useState(preset.budget || user?.monthlyBudget || 800);
  const [selectedCats, setSelectedCats] = useState(preset.categories || []);
  const [picked, setPicked] = useState(preset.requiredProducts || []);
  const [excluded, setExcluded] = useState([]);
  const [preferredBrands, setPreferredBrands] = useState([]);

  const [query, setQuery] = useState('');
  const [excludeQuery, setExcludeQuery] = useState('');
  const [preferEssentials, setPreferEssentials] = useState(true);
  const [prioritizeLowerCost, setPrioritizeLowerCost] = useState(true);
  const [prioritizeQuantities, setPrioritizeQuantities] = useState(false);

  const [basket, setBasket] = useState(null);
  const [busy, setBusy] = useState(false);
  const [swappingId, setSwappingId] = useState(null);

  function loadInitial() {
    setLoading(true);
    setError('');
    Promise.all([getCategories(), listProducts({ limit: 100, inStock: 'true' })])
      .then(([cats, products]) => {
        setCategories(cats.categories || []);
        setCatalog(products.products || []);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadInitial();
  }, []);

  useEffect(() => {
    if (!user) {
      setSavedBaskets([]);
      return;
    }
    getBaskets()
      .then((data) => setSavedBaskets(data.baskets || []))
      .catch(() => {});
  }, [user]);

  const brands = useMemo(() => [...new Set(catalog.map((p) => p.brand))].sort(), [catalog]);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    return catalog.filter((p) => p.name.toLowerCase().includes(q)).slice(0, 6);
  }, [catalog, query]);

  const excludeSuggestions = useMemo(() => {
    const q = excludeQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    const exIds = new Set(excluded.map((e) => e._id));
    return catalog.filter((p) => !exIds.has(p._id) && p.name.toLowerCase().includes(q)).slice(0, 6);
  }, [catalog, excludeQuery, excluded]);

  function toggleCat(name) {
    setSelectedCats((current) =>
      current.includes(name) ? current.filter((item) => item !== name) : [...current, name]
    );
  }

  function toggleBrand(brand) {
    setPreferredBrands((current) =>
      current.includes(brand) ? current.filter((b) => b !== brand) : [...current, brand]
    );
  }

  function addDesired(product) {
    setPicked((current) => {
      if (current.some((item) => item.productId === product._id)) return current;
      return [...current, { productId: product._id, name: product.name, quantity: 1 }];
    });
    setExcluded((current) => current.filter((e) => e._id !== product._id));
    setQuery('');
  }

  function addExcluded(product) {
    setExcluded((current) => {
      if (current.some((item) => item._id === product._id)) return current;
      return [...current, { _id: product._id, name: product.name }];
    });
    setPicked((current) => current.filter((p) => p.productId !== product._id));
    setExcludeQuery('');
  }

  function recomputeBasket(nextItems, currentBasket) {
    const basketTotal = Number(nextItems.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2));
    const remainingBudget = Number(Math.max(0, currentBasket.budget - basketTotal).toFixed(2));
    const budgetUsagePercent = Number(Math.min(100, (basketTotal / currentBasket.budget) * 100).toFixed(1));
    const usedIds = new Set(nextItems.map((i) => i.product._id));
    const alternatives = catalog
      .filter((p) => !usedIds.has(p._id) && p.stock > 0 && p.price <= remainingBudget)
      .slice(0, 6);

    return {
      ...currentBasket,
      items: nextItems,
      basketTotal,
      remainingBudget,
      budgetUsagePercent,
      alternatives,
    };
  }

  async function generate(customExcludes) {
    const excludeIds = (customExcludes ?? excluded.map((e) => e._id));
    setBusy(true);
    setSwappingId(null);
    try {
      const data = await generateSmartBasket({
        budget: Number(budget),
        categories: selectedCats,
        requiredProducts: picked.map((item) => ({ productId: item.productId, quantity: item.quantity })),
        preferences: {
          preferEssentials,
          prioritizeLowerCost,
          prioritizeQuantities,
          preferredBrands,
          excludeProductIds: excludeIds,
        },
      });
      setBasket(data.basket);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  function updateBasketItemQty(productId, delta) {
    if (!basket) return;
    const item = basket.items.find((i) => i.product._id === productId);
    if (!item) return;

    const nextQty = item.quantity + delta;
    if (nextQty <= 0) {
      removeItem(productId);
      return;
    }
    if (nextQty > item.product.stock) {
      notify(`Only ${item.product.stock} of ${item.product.name} in stock.`, 'error');
      return;
    }
    if (delta > 0 && basket.basketTotal + item.product.price > basket.budget) {
      notify('Adding another unit exceeds your target budget.', 'error');
      return;
    }

    const nextItems = basket.items.map((i) =>
      i.product._id === productId
        ? { ...i, quantity: nextQty, lineTotal: Number((i.product.price * nextQty).toFixed(2)) }
        : i
    );
    setBasket(recomputeBasket(nextItems, basket));
  }

  function removeItem(productId) {
    if (!basket) return;
    const target = basket.items.find((i) => i.product._id === productId);
    if (target) {
      setExcluded((current) =>
        current.some((e) => e._id === productId) ? current : [...current, { _id: productId, name: target.product.name }]
      );
    }
    const nextItems = basket.items.filter((item) => item.product._id !== productId);
    setBasket(recomputeBasket(nextItems, basket));
  }

  function replaceItemWith(oldProductId, replacement) {
    if (!basket) return;
    const oldItem = basket.items.find((i) => i.product._id === oldProductId);
    const maxBudgetForSlot = basket.remainingBudget + (oldItem ? oldItem.lineTotal : 0);
    if (replacement.price > maxBudgetForSlot) {
      notify(`${replacement.name} exceeds the remaining budget for this slot.`, 'error');
      return;
    }
    const nextItems = basket.items.map((i) =>
      i.product._id === oldProductId
        ? {
            product: replacement,
            quantity: 1,
            lineTotal: Number(replacement.price.toFixed(2)),
            reason: `Swapped in (${replacement.category})`,
          }
        : i
    );
    setSwappingId(null);
    setBasket(recomputeBasket(nextItems, basket));
    notify(`Replaced with ${replacement.name}.`);
  }

  function addAlternative(product) {
    if (!basket) return;
    if (product.price > basket.remainingBudget) {
      notify('Not enough remaining budget for this item.', 'error');
      return;
    }
    const nextItems = [
      ...basket.items,
      {
        product,
        quantity: 1,
        lineTotal: Number(product.price.toFixed(2)),
        reason: 'Added from remaining budget',
      },
    ];
    setBasket(recomputeBasket(nextItems, basket));
  }

  function getReplacementsFor(item) {
    if (!basket) return [];
    const usedIds = new Set(basket.items.map((i) => i.product._id));
    const maxAllowed = basket.remainingBudget + item.lineTotal;
    return catalog
      .filter(
        (p) =>
          !usedIds.has(p._id) &&
          p.stock > 0 &&
          p.category === item.product.category &&
          p.price <= maxAllowed
      )
      .slice(0, 4);
  }

  async function addAllToCart() {
    if (!basket?.items?.length) return;
    const ok = await addBatch(
      basket.items.map((item) => ({ productId: item.product._id, quantity: item.quantity })),
      'merge',
      'Smart Basket'
    );
    if (ok) navigate('/cart');
  }

  async function saveCurrentBasket() {
    if (!user) {
      notify('Sign in to save a Smart Basket.', 'error');
      navigate('/login', { state: { from: '/smart-basket' } });
      return;
    }
    try {
      await saveBasket({
        name: `Basket ${formatINR(basket.budget)} (${basket.items.length} items)`,
        budget: Number(basket.budget),
        categories: selectedCats,
        preferences: { preferEssentials, prioritizeLowerCost, prioritizeQuantities, preferredBrands },
        items: basket.items.map((item) => ({ productId: item.product._id, quantity: item.quantity })),
        totalCost: basket.basketTotal,
      });
      const updated = await getBaskets();
      setSavedBaskets(updated.baskets || []);
      notify('Basket saved to your account.');
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  function loadSavedBasket(saved) {
    setBudget(saved.budget);
    setSelectedCats(saved.categories || []);
    const items = (saved.items || []).map((it) => ({
      product: it.product,
      quantity: it.quantity,
      lineTotal: Number((it.product.price * it.quantity).toFixed(2)),
      reason: 'Loaded from saved basket',
    }));
    const basketTotal = Number(items.reduce((s, i) => s + i.lineTotal, 0).toFixed(2));
    setBasket({
      items,
      basketTotal,
      budget: saved.budget,
      remainingBudget: Number(Math.max(0, saved.budget - basketTotal).toFixed(2)),
      budgetUsagePercent: Number(Math.min(100, (basketTotal / saved.budget) * 100).toFixed(1)),
      missingRequestedItems: [],
      alternatives: [],
      algorithmNote: 'Loaded from your saved Smart Basket.',
    });
  }

  async function removeSavedBasket(id) {
    try {
      await deleteBasket(id);
      setSavedBaskets((prev) => prev.filter((b) => b._id !== id));
      notify('Saved basket removed.');
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  if (loading) return <LoadingState label="Opening Smart Basket…" />;
  if (error) return <ErrorState message={error} onRetry={loadInitial} />;

  return (
    <div className="space-y-10">
      <div className="grid gap-8 lg:grid-cols-[360px_1fr]">
        <form
          className="panel h-fit space-y-5 p-5"
          onSubmit={(event) => {
            event.preventDefault();
            generate();
          }}
        >
          <div>
            <p className="kicker">Signature planner</p>
            <h1 className="mt-1 font-serif text-4xl">Smart Basket</h1>
            <p className="mt-2 text-sm leading-6 text-muted">
              Builds a practical grocery mix from live stock using a bounded multi-pass greedy selection.
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium">
              Target budget (₹)
              <input
                className="field mt-1.5"
                required
                min="1"
                type="number"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
              />
            </label>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {BUDGET_PRESETS.map((amt) => (
                <button
                  type="button"
                  key={amt}
                  onClick={() => setBudget(amt)}
                  className={
                    Number(budget) === amt
                      ? 'border border-forest bg-forest px-2.5 py-1 text-xs text-paper'
                      : 'border border-line bg-paper px-2.5 py-1 text-xs text-ink hover:border-sage'
                  }
                >
                  {formatINR(amt)}
                </button>
              ))}
            </div>
          </div>

          <fieldset>
            <legend className="text-sm font-medium">Aisles to prioritize</legend>
            <p className="text-xs text-muted">Leave unselected to balance across all aisles.</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {categories.map((category) => (
                <button
                  type="button"
                  key={category.name}
                  onClick={() => toggleCat(category.name)}
                  className={
                    selectedCats.includes(category.name)
                      ? 'btn-primary px-3 py-1.5 text-xs'
                      : 'btn-line px-3 py-1.5 text-xs'
                  }
                >
                  {category.name}
                </button>
              ))}
            </div>
          </fieldset>

          <div>
            <label className="block text-sm font-medium">
              Must-have items
              <input
                className="field mt-1.5"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search in-stock items to include"
              />
            </label>
            {suggestions.length > 0 && (
              <ul className="mt-1 border border-line bg-paper text-sm">
                {suggestions.map((product) => (
                  <li key={product._id}>
                    <button
                      type="button"
                      className="flex w-full justify-between px-3 py-2 text-left hover:bg-card"
                      onClick={() => addDesired(product)}
                    >
                      <span>{product.name}</span>
                      <span className="text-muted">{formatINR(product.price)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {picked.length > 0 && (
              <div className="mt-2 space-y-1.5">
                {picked.map((item) => (
                  <div key={item.productId} className="flex items-center gap-2 border border-line bg-paper px-2.5 py-1.5 text-xs">
                    <span className="flex-1 truncate">{item.name}</span>
                    <input
                      className="field w-14 py-1 text-center text-xs"
                      type="number"
                      min="1"
                      value={item.quantity}
                      onChange={(e) =>
                        setPicked((current) =>
                          current.map((row) =>
                            row.productId === item.productId ? { ...row, quantity: Number(e.target.value) } : row
                          )
                        )
                      }
                    />
                    <button
                      type="button"
                      className="text-terracotta hover:underline"
                      onClick={() => setPicked((current) => current.filter((row) => row.productId !== item.productId))}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium">
              Exclude items
              <input
                className="field mt-1.5"
                value={excludeQuery}
                onChange={(e) => setExcludeQuery(e.target.value)}
                placeholder="Search items to leave out"
              />
            </label>
            {excludeSuggestions.length > 0 && (
              <ul className="mt-1 border border-line bg-paper text-sm">
                {excludeSuggestions.map((product) => (
                  <li key={product._id}>
                    <button
                      type="button"
                      className="w-full px-3 py-2 text-left hover:bg-card"
                      onClick={() => addExcluded(product)}
                    >
                      Exclude {product.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {excluded.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {excluded.map((ex) => (
                  <button
                    type="button"
                    key={ex._id}
                    onClick={() => setExcluded((c) => c.filter((item) => item._id !== ex._id))}
                    className="border border-terracotta/40 bg-paper px-2 py-1 text-xs text-terracotta"
                    title="Click to remove exclusion"
                  >
                    × {ex.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {brands.length > 0 && (
            <div>
              <p className="text-sm font-medium">Preferred brands (optional)</p>
              <div className="mt-1.5 flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                {brands.map((brand) => (
                  <button
                    type="button"
                    key={brand}
                    onClick={() => toggleBrand(brand)}
                    className={
                      preferredBrands.includes(brand)
                        ? 'border border-sage bg-sage px-2 py-1 text-xs text-paper'
                        : 'border border-line bg-paper px-2 py-1 text-xs text-muted hover:text-ink'
                    }
                  >
                    {brand}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2 border-t border-line pt-3 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={preferEssentials} onChange={(e) => setPreferEssentials(e.target.checked)} />
              Prefer everyday essentials
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={prioritizeLowerCost} onChange={(e) => setPrioritizeLowerCost(e.target.checked)} />
              Prefer lower item prices
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={prioritizeQuantities} onChange={(e) => setPrioritizeQuantities(e.target.checked)} />
              Scale up staple quantities
            </label>
          </div>

          <button className="btn-primary w-full" disabled={busy}>
            {busy ? 'Building basket…' : 'Generate Smart Basket'}
          </button>
        </form>

        <section>
          {!basket ? (
            <div className="panel p-8">
              <p className="kicker">How it works</p>
              <h2 className="mt-2 font-serif text-3xl">Your basket appears here.</h2>
              <p className="mt-3 max-w-lg text-sm leading-6 text-muted">
                Choose a budget on the left and press Generate Smart Basket. We check live MongoDB inventory, ensure coverage across your selected aisles, and leave room for you to swap or adjust quantities before sending everything to your cart.
              </p>
              <div className="mt-6 grid gap-3 sm:grid-cols-3">
                <div className="border border-line bg-paper p-3.5 text-sm">
                  <p className="font-medium">1. Stock verified</p>
                  <p className="mt-1 text-xs text-muted">Out-of-stock items are skipped automatically.</p>
                </div>
                <div className="border border-line bg-paper p-3.5 text-sm">
                  <p className="font-medium">2. Unit-value aware</p>
                  <p className="mt-1 text-xs text-muted">Ranks candidates by unit price or sticker price.</p>
                </div>
                <div className="border border-line bg-paper p-3.5 text-sm">
                  <p className="font-medium">3. Editable mix</p>
                  <p className="mt-1 text-xs text-muted">Adjust quantities, swap alternatives, or exclude.</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="panel p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-4">
                  <div>
                    <p className="kicker">Basket summary</p>
                    <h2 className="mt-1 font-serif text-4xl">{formatINR(basket.basketTotal)}</h2>
                  </div>
                  <div className="text-right text-sm">
                    <p className="font-medium text-forest">{formatINR(basket.remainingBudget)} remaining</p>
                    <p className="text-xs text-muted">
                      of {formatINR(basket.budget)} ({basket.budgetUsagePercent}% used · {basket.items.length} items)
                    </p>
                  </div>
                </div>
                <div className="mt-4 h-2 bg-paper">
                  <div
                    className="h-2 bg-sage transition-all"
                    style={{ width: `${Math.min(100, basket.budgetUsagePercent || 0)}%` }}
                  />
                </div>
                {basket.statusMessage && <p className="mt-3 text-sm text-terracotta">{basket.statusMessage}</p>}
                {basket.algorithmNote && <p className="mt-3 text-xs leading-5 text-muted">{basket.algorithmNote}</p>}
              </div>

              {basket.items.length === 0 ? (
                <div className="panel p-6 text-sm text-muted">
                  No in-stock items fit this budget and filter combination. Try raising the budget or clearing an aisle/exclusion filter.
                </div>
              ) : (
                <div className="space-y-3">
                  {basket.items.map((item) => {
                    const swapOptions = swappingId === item.product._id ? getReplacementsFor(item) : [];
                    return (
                      <article key={item.product._id} className="panel p-4">
                        <div className="flex flex-wrap items-center gap-4">
                          <img
                            src={item.product.image}
                            alt={item.product.name}
                            className="h-20 w-16 shrink-0 bg-paper object-cover"
                          />
                          <div className="min-w-0 flex-1 text-sm">
                            <p className="text-[11px] uppercase tracking-wide text-sage">{item.product.category}</p>
                            <Link to={`/product/${item.product._id}`} className="font-medium hover:underline">
                              {item.product.name}
                            </Link>
                            <p className="text-xs text-muted">
                              {formatINR(item.product.price)} / {item.product.unit} · {item.reason} · {item.product.stock} in stock
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="inline-flex items-center border border-line bg-paper">
                              <button
                                type="button"
                                className="px-2 py-1 hover:bg-card"
                                aria-label="Decrease quantity"
                                onClick={() => updateBasketItemQty(item.product._id, -1)}
                              >
                                <Minus size={13} />
                              </button>
                              <span className="min-w-[1.75rem] text-center text-xs font-medium">{item.quantity}</span>
                              <button
                                type="button"
                                className="px-2 py-1 hover:bg-card"
                                aria-label="Increase quantity"
                                onClick={() => updateBasketItemQty(item.product._id, 1)}
                              >
                                <Plus size={13} />
                              </button>
                            </div>
                            <span className="min-w-[4.5rem] text-right text-sm font-medium">
                              {formatINR(item.lineTotal)}
                            </span>
                            <button
                              type="button"
                              className="btn-line px-2.5 py-1.5 text-xs"
                              onClick={() =>
                                setSwappingId((cur) => (cur === item.product._id ? null : item.product._id))
                              }
                            >
                              <ArrowLeftRight size={13} /> Swap
                            </button>
                            <button
                              type="button"
                              className="btn-quiet text-terracotta"
                              aria-label={`Remove ${item.product.name}`}
                              onClick={() => removeItem(item.product._id)}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>

                        {swappingId === item.product._id && (
                          <div className="mt-3 border-t border-line pt-3">
                            <p className="text-xs font-medium text-muted">
                              Replace with another in-stock {item.product.category} item within budget:
                            </p>
                            {swapOptions.length === 0 ? (
                              <p className="mt-1 text-xs text-muted">No other affordable options in this aisle.</p>
                            ) : (
                              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                                {swapOptions.map((alt) => (
                                  <button
                                    type="button"
                                    key={alt._id}
                                    onClick={() => replaceItemWith(item.product._id, alt)}
                                    className="flex items-center justify-between border border-line bg-paper px-3 py-2 text-left text-xs hover:border-sage"
                                  >
                                    <span className="truncate pr-2">{alt.name} ({alt.unit})</span>
                                    <span className="shrink-0 font-medium">{formatINR(alt.price)}</span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}

              {basket.missingRequestedItems?.length > 0 && (
                <div className="panel border-terracotta/40 p-4 text-sm">
                  <p className="font-medium text-terracotta">Requested items that could not fit completely</p>
                  {basket.missingRequestedItems.map((miss) => (
                    <div key={`${miss.productId}-${miss.reason}`} className="mt-2 text-xs text-muted">
                      <span className="font-medium text-ink">{miss.name}:</span> {miss.reason}
                    </div>
                  ))}
                </div>
              )}

              {basket.alternatives?.length > 0 && (
                <div className="panel p-4">
                  <h3 className="font-serif text-2xl">Room left in your budget</h3>
                  <p className="mt-1 text-xs text-muted">
                    Add any of these within your remaining {formatINR(basket.remainingBudget)}.
                  </p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {basket.alternatives.map((product) => (
                      <button
                        type="button"
                        key={product._id}
                        className="flex items-center justify-between border border-line bg-paper px-3 py-2.5 text-left text-sm hover:border-sage"
                        onClick={() => addAlternative(product)}
                      >
                        <span className="truncate pr-2">
                          + {product.name} <span className="text-xs text-muted">({product.unit})</span>
                        </span>
                        <span className="shrink-0 font-medium">{formatINR(product.price)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-3">
                <button type="button" className="btn-line" disabled={busy} onClick={() => generate()}>
                  <RefreshCw size={15} /> Regenerate
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  disabled={!basket.items.length}
                  onClick={addAllToCart}
                >
                  <ShoppingBasket size={15} /> Add basket to cart
                </button>
                <button
                  type="button"
                  className="btn-line"
                  disabled={!basket.items.length}
                  onClick={saveCurrentBasket}
                >
                  <Bookmark size={15} /> Save basket
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {savedBaskets.length > 0 && (
        <section className="border-t border-line pt-8">
          <p className="kicker">Saved presets</p>
          <h2 className="mt-1 font-serif text-3xl">Your saved Smart Baskets</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {savedBaskets.map((saved) => (
              <div key={saved._id} className="panel flex flex-col justify-between p-4 text-sm">
                <div>
                  <p className="font-medium">{saved.name}</p>
                  <p className="mt-1 text-xs text-muted">
                    {saved.items.length} items · Cost {formatINR(saved.totalCost)} / Budget {formatINR(saved.budget)}
                  </p>
                </div>
                <div className="mt-4 flex gap-2">
                  <button type="button" className="btn-line px-3 py-1.5 text-xs" onClick={() => loadSavedBasket(saved)}>
                    Load
                  </button>
                  <button
                    type="button"
                    className="btn-quiet text-xs text-terracotta"
                    onClick={() => removeSavedBasket(saved._id)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
