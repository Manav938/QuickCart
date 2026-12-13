import { useEffect, useState } from 'react';
import { CheckCheck, Copy, Minus, Plus, Save, ShoppingBasket, Sparkles, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  addListItem,
  createList,
  deleteList,
  duplicateList,
  getLists,
  removeListItem,
  updateList,
  updateListItem,
} from '../api/accountApi.js';
import { listProducts } from '../api/productsApi.js';
import { EmptyState } from '../components/EmptyState.jsx';
import { ErrorState } from '../components/ErrorState.jsx';
import { LoadingState } from '../components/LoadingState.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useNotify } from '../context/NotificationContext.jsx';
import { formatINR } from '../utils/currency.js';

export default function Lists() {
  const notify = useNotify();
  const navigate = useNavigate();
  const { addBatch } = useCart();
  const [lists, setLists] = useState([]);
  const [activeId, setActiveId] = useState('');
  const [name, setName] = useState('');
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  function apply(data, preferred) {
    const next = data.lists || [];
    setLists(next);
    setActiveId((current) =>
      preferred || (next.some((list) => list._id === current) ? current : next[0]?._id || '')
    );
  }

  function load() {
    setLoading(true);
    setError('');
    getLists()
      .then((data) => apply(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setHits([]);
      return undefined;
    }
    const timer = setTimeout(() => {
      listProducts({ search: q, limit: 6 })
        .then((data) => setHits(data.products || []))
        .catch(() => setHits([]));
    }, 220);
    return () => clearTimeout(timer);
  }, [query]);

  const active = lists.find((list) => list._id === activeId);

  async function create(event) {
    event.preventDefault();
    try {
      const data = await createList({ name });
      setName('');
      apply(data, data.lists?.[data.lists.length - 1]?._id);
      notify('List created.');
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function run(action, successMessage) {
    try {
      apply(await action());
      if (successMessage) notify(successMessage);
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function markAllCompleted() {
    if (!active || active.items.length === 0) return;
    const allCompleted = active.items.every((item) => item.completed);
    const updatedItems = active.items.map((item) => ({
      productId: item.product._id,
      quantity: item.quantity,
      completed: !allCompleted,
    }));
    await run(
      () => updateList(active._id, { name: active.name, items: updatedItems }),
      allCompleted ? 'Marked items active.' : 'List marked completed.'
    );
  }

  async function toCart() {
    if (!active || active.items.length === 0) return;
    const remainingItems = active.items.filter((i) => !i.completed);
    const source = remainingItems.length > 0 ? remainingItems : active.items;
    const ok = await addBatch(
      source.map((item) => ({ productId: item.product._id, quantity: item.quantity })),
      'merge',
      active.name
    );
    if (ok) navigate('/cart');
  }

  function toSmartBasket() {
    if (!active) return;
    const estimatedBudget = Math.max(
      300,
      Math.ceil(active.items.reduce((sum, it) => sum + it.product.price * it.quantity, 0) * 1.25)
    );
    navigate('/smart-basket', {
      state: {
        budget: estimatedBudget,
        requiredProducts: active.items.map((item) => ({
          productId: item.product._id,
          name: item.product.name,
          quantity: item.quantity,
        })),
        categories: [...new Set(active.items.map((item) => item.product.category))],
      },
    });
  }

  if (loading) return <LoadingState label="Loading shopping lists…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const activeTotal = active
    ? active.items.reduce((sum, item) => sum + item.product.price * item.quantity, 0)
    : 0;
  const allDone = Boolean(active?.items?.length && active.items.every((i) => i.completed));

  return (
    <div>
      <p className="kicker">Planning</p>
      <h1 className="font-serif text-4xl">Shopping lists</h1>
      <p className="mt-2 text-sm text-muted">
        Keep reusable grocery checklists in your account and send them straight to your cart or Smart Basket.
      </p>

      <form onSubmit={create} className="mt-5 flex max-w-lg gap-2">
        <input
          className="field"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New list name (e.g. Weeknight Dinner)"
        />
        <button className="btn-primary shrink-0" type="submit">
          Create list
        </button>
      </form>

      {lists.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="No shopping lists yet"
            text="Create a list above for weekly staples, recipes, or household restocks."
          />
        </div>
      ) : (
        <div className="mt-6 grid gap-6 md:grid-cols-[240px_1fr]">
          <ul className="space-y-2">
            {lists.map((list) => {
              const count = list.items?.length || 0;
              return (
                <li key={list._id}>
                  <button
                    type="button"
                    className={
                      list._id === activeId
                        ? 'btn-primary w-full justify-between text-left'
                        : 'btn-line w-full justify-between text-left'
                    }
                    onClick={() => setActiveId(list._id)}
                  >
                    <span className="truncate">{list.name}</span>
                    <span className="text-xs opacity-75">{count}</span>
                  </button>
                </li>
              );
            })}
          </ul>

          {active && (
            <section className="panel p-5">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  className="field flex-1 font-serif text-2xl"
                  value={active.name}
                  onChange={(e) =>
                    setLists((current) =>
                      current.map((list) =>
                        list._id === active._id ? { ...list, name: e.target.value } : list
                      )
                    )
                  }
                />
                <button
                  type="button"
                  className="btn-line px-3 py-2.5 text-xs"
                  onClick={() => run(() => updateList(active._id, { name: active.name }), 'List saved.')}
                >
                  <Save size={14} /> Save
                </button>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4 text-sm">
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn-primary px-3 py-2 text-xs" onClick={toCart}>
                    <ShoppingBasket size={14} /> Convert to cart
                  </button>
                  <button type="button" className="btn-line px-3 py-2 text-xs" onClick={toSmartBasket}>
                    <Sparkles size={14} /> Convert to Smart Basket
                  </button>
                  <button
                    type="button"
                    className="btn-line px-3 py-2 text-xs"
                    onClick={markAllCompleted}
                    disabled={!active.items.length}
                  >
                    <CheckCheck size={14} /> {allDone ? 'Reopen items' : 'Mark completed'}
                  </button>
                  <button
                    type="button"
                    className="btn-line px-3 py-2 text-xs"
                    onClick={() => run(() => duplicateList(active._id), 'List duplicated.')}
                  >
                    <Copy size={14} /> Duplicate
                  </button>
                  <button
                    type="button"
                    className="btn-quiet text-xs text-terracotta"
                    onClick={() => run(() => deleteList(active._id), 'List deleted.')}
                  >
                    <Trash2 size={14} /> Delete
                  </button>
                </div>
                <span className="text-xs text-muted">
                  Est. total: <strong className="text-ink">{formatINR(activeTotal)}</strong>
                </span>
              </div>

              <div className="mt-4">
                <input
                  className="field"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search catalog to add a product…"
                />
                {hits.length > 0 && (
                  <div className="mt-1 border border-line bg-paper">
                    {hits.map((product) => (
                      <button
                        type="button"
                        key={product._id}
                        className="flex w-full items-center justify-between border-b border-line px-3 py-2 text-left text-sm last:border-0 hover:bg-card"
                        onClick={() => {
                          setQuery('');
                          setHits([]);
                          run(() => addListItem(active._id, product._id, 1), `${product.name} added.`);
                        }}
                      >
                        <span>
                          {product.name} <span className="text-xs text-muted">({product.unit})</span>
                        </span>
                        <span className="text-xs font-medium">{formatINR(product.price)}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {active.items.length === 0 ? (
                <p className="mt-6 text-sm text-muted">This list is empty. Search above to add items.</p>
              ) : (
                <ul className="mt-4 divide-y divide-line">
                  {active.items.map((item) => (
                    <li key={item._id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                      <input
                        type="checkbox"
                        checked={item.completed}
                        onChange={(e) =>
                          run(() => updateListItem(active._id, item._id, { completed: e.target.checked }))
                        }
                        aria-label={`Mark ${item.product.name} complete`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className={item.completed ? 'text-muted line-through' : 'font-medium'}>
                          {item.product.name}
                        </p>
                        <p className="text-xs text-muted">
                          {item.product.unit} · {formatINR(item.product.price)} each
                        </p>
                      </div>
                      <div className="inline-flex items-center border border-line bg-paper">
                        <button
                          type="button"
                          className="px-2 py-1 hover:bg-card"
                          aria-label="Decrease quantity"
                          onClick={() =>
                            run(() => updateListItem(active._id, item._id, { quantity: item.quantity - 1 }))
                          }
                        >
                          <Minus size={12} />
                        </button>
                        <span className="min-w-[1.75rem] text-center text-xs">{item.quantity}</span>
                        <button
                          type="button"
                          className="px-2 py-1 hover:bg-card"
                          aria-label="Increase quantity"
                          onClick={() =>
                            run(() => updateListItem(active._id, item._id, { quantity: item.quantity + 1 }))
                          }
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                      <span className="min-w-[4rem] text-right text-xs font-medium">
                        {formatINR(item.product.price * item.quantity)}
                      </span>
                      <button
                        type="button"
                        className="btn-quiet text-xs text-terracotta"
                        onClick={() => run(() => removeListItem(active._id, item._id))}
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
