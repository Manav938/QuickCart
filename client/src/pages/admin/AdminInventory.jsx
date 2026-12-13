import { useEffect, useState } from 'react';
import { History, X } from 'lucide-react';
import { getInventory, updateStock } from '../../api/adminApi.js';
import { ErrorState } from '../../components/ErrorState.jsx';
import { LoadingState } from '../../components/LoadingState.jsx';
import { useNotify } from '../../context/NotificationContext.jsx';
import { formatINR } from '../../utils/currency.js';

export default function AdminInventory() {
  const notify = useNotify();
  const [items, setItems] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [filter, setFilter] = useState('all');
  const [historyProduct, setHistoryProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  function load() {
    setLoading(true);
    setError('');
    getInventory()
      .then((data) => {
        const list = data.inventory || [];
        setItems(list);
        setDrafts(Object.fromEntries(list.map((p) => [p._id, p.stock])));
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
  }, []);

  async function saveStock(product) {
    const nextStock = Number(drafts[product._id]);
    setBusyId(product._id);
    try {
      const data = await updateStock(product._id, nextStock, 'Admin inventory desk adjustment');
      setItems((prev) => prev.map((p) => (p._id === product._id ? data.product : p)));
      notify(`Updated stock for ${product.name} to ${nextStock}.`);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  }

  if (loading) return <LoadingState label="Loading inventory…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const lowCount = items.filter((p) => p.stock > 0 && p.stock <= 5).length;
  const outCount = items.filter((p) => p.stock === 0).length;

  const visible = items.filter((p) => {
    if (filter === 'low') return p.stock > 0 && p.stock <= 5;
    if (filter === 'out') return p.stock === 0;
    return true;
  });

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="kicker">Stockroom</p>
          <h1 className="font-serif text-4xl">Inventory management</h1>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={filter === 'all' ? 'btn-primary px-3 py-1.5' : 'btn-line px-3 py-1.5'}
          >
            All ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('low')}
            className={filter === 'low' ? 'btn-primary px-3 py-1.5' : 'btn-line px-3 py-1.5'}
          >
            Low stock ({lowCount})
          </button>
          <button
            type="button"
            onClick={() => setFilter('out')}
            className={filter === 'out' ? 'btn-terracotta px-3 py-1.5' : 'btn-line px-3 py-1.5'}
          >
            Out of stock ({outCount})
          </button>
        </div>
      </header>

      <div className="panel overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-paper text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="px-4 py-3">Item</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Price</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Quantity</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {visible.map((p) => {
              const status =
                p.stock === 0 ? 'Out of stock' : p.stock <= 5 ? 'Low stock' : 'In stock';
              return (
                <tr key={p._id}>
                  <td className="px-4 py-3">
                    <p className="font-medium">{p.name}</p>
                    <p className="text-xs text-muted">{p.brand} · {p.unit}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">{p.category}</td>
                  <td className="px-4 py-3">{formatINR(p.price)}</td>
                  <td className="px-4 py-3 text-xs">
                    <span
                      className={
                        p.stock === 0
                          ? 'bg-terracotta px-2 py-0.5 text-paper'
                          : p.stock <= 5
                          ? 'border border-terracotta/50 px-2 py-0.5 text-terracotta'
                          : 'border border-line px-2 py-0.5 text-sage'
                      }
                    >
                      {status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="number"
                      min="0"
                      className="field w-24 py-1.5"
                      value={drafts[p._id] ?? p.stock}
                      onChange={(e) => setDrafts({ ...drafts, [p._id]: e.target.value })}
                    />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-2">
                      <button
                        type="button"
                        className="btn-line px-3 py-1.5 text-xs"
                        disabled={busyId === p._id}
                        onClick={() => saveStock(p)}
                      >
                        {busyId === p._id ? 'Saving…' : 'Save'}
                      </button>
                      <button
                        type="button"
                        className="btn-line px-2.5 py-1.5 text-xs"
                        onClick={() => setHistoryProduct(p)}
                        title="View stock audit history"
                      >
                        <History size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {historyProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
          <div className="panel max-h-[85vh] w-full max-w-lg overflow-y-auto bg-card p-6 shadow-soft">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div>
                <p className="kicker">Stock ledger</p>
                <h2 className="font-serif text-2xl">{historyProduct.name}</h2>
              </div>
              <button type="button" onClick={() => setHistoryProduct(null)} aria-label="Close">
                <X size={18} />
              </button>
            </div>
            {(historyProduct.stockHistory || []).length === 0 ? (
              <p className="py-6 text-sm text-muted">No stock history recorded yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-line text-xs">
                {historyProduct.stockHistory.map((h, i) => (
                  <li key={`${h.createdAt}-${i}`} className="flex items-center justify-between gap-3 py-2.5">
                    <div>
                      <p className="font-medium text-ink">{h.reason}</p>
                      <p className="text-muted">
                        {h.changedBy} · {h.createdAt ? new Date(h.createdAt).toLocaleString() : 'Seeded'}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className={`font-medium ${h.delta >= 0 ? 'text-forest' : 'text-terracotta'}`}>
                        {h.delta >= 0 ? `+${h.delta}` : h.delta}
                      </p>
                      <p className="text-muted">
                        {h.previousStock} → {h.newStock}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
