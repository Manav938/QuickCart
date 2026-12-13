import { useEffect, useState } from 'react';
import { Eye, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import {
  getCustomerDetail,
  listCustomers,
  updateCustomerStatus,
} from '../../api/adminApi.js';
import { EmptyState } from '../../components/EmptyState.jsx';
import { ErrorState } from '../../components/ErrorState.jsx';
import { LoadingState } from '../../components/LoadingState.jsx';
import { useNotify } from '../../context/NotificationContext.jsx';
import { formatINR } from '../../utils/currency.js';

export default function AdminCustomers() {
  const notify = useNotify();
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  function load() {
    setLoading(true);
    setError('');
    listCustomers({ search, status: statusFilter })
      .then((d) => setCustomers(d.customers || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    const timer = setTimeout(load, 180);
    return () => clearTimeout(timer);
  }, [search, statusFilter]);

  async function inspect(customerId) {
    setLoadingDetail(true);
    try {
      const data = await getCustomerDetail(customerId);
      setDetail(data);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoadingDetail(false);
    }
  }

  async function toggleStatus(customer) {
    try {
      const next = !customer.isActive;
      await updateCustomerStatus(customer._id, { isActive: next });
      notify(`${customer.name} ${next ? 'activated' : 'disabled'}.`);
      load();
      if (detail?.customer?._id === customer._id) {
        setDetail((cur) => ({ ...cur, customer: { ...cur.customer, isActive: next } }));
      }
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="kicker">Accounts</p>
        <h1 className="font-serif text-4xl">Customer management</h1>
      </div>

      <div className="flex flex-wrap gap-3">
        <input
          className="field max-w-sm"
          placeholder="Search customer by name, email, or phone…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="field w-auto"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">All accounts</option>
          <option value="active">Active only</option>
          <option value="disabled">Disabled only</option>
        </select>
      </div>

      {loading && <LoadingState label="Loading customers…" />}
      {error && <ErrorState message={error} onRetry={load} />}
      {!loading && !error && customers.length === 0 && (
        <EmptyState title="No customers match" text="Try another search query or status filter." />
      )}

      {!loading && !error && customers.length > 0 && (
        <div className="panel overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-paper text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Orders</th>
                <th className="px-4 py-3">Total spent</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {customers.map((c) => (
                <tr key={c._id}>
                  <td className="px-4 py-3">
                    <p className="font-medium">{c.name}</p>
                    <p className="text-xs text-muted">{c.email}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted">{c.phone || '—'}</td>
                  <td className="px-4 py-3">{c.orderCount}</td>
                  <td className="px-4 py-3 font-medium">{formatINR(c.totalSpent)}</td>
                  <td className="px-4 py-3 text-xs">
                    <span className={c.isActive ? 'text-forest' : 'text-terracotta'}>
                      {c.isActive ? 'Active' : 'Disabled'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-2">
                      <button
                        type="button"
                        className="btn-line px-2.5 py-1 text-xs"
                        onClick={() => inspect(c._id)}
                      >
                        <Eye size={12} /> Profile
                      </button>
                      <button
                        type="button"
                        className="btn-line px-2.5 py-1 text-xs"
                        onClick={() => toggleStatus(c)}
                        title={c.isActive ? 'Disable account' : 'Activate account'}
                      >
                        {c.isActive ? <ShieldAlert size={12} className="text-terracotta" /> : <ShieldCheck size={12} className="text-forest" />}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(loadingDetail || detail) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
          <div className="panel max-h-[88vh] w-full max-w-2xl overflow-y-auto bg-card p-6 shadow-soft">
            {loadingDetail ? (
              <LoadingState label="Loading customer profile…" />
            ) : (
              <>
                <div className="flex items-start justify-between border-b border-line pb-3">
                  <div>
                    <p className="kicker">Customer profile</p>
                    <h2 className="font-serif text-2xl">{detail.customer.name}</h2>
                    <p className="text-xs text-muted">
                      {detail.customer.email} · {detail.customer.phone || 'No phone'} · Budget{' '}
                      {formatINR(detail.customer.monthlyBudget || 0)}
                    </p>
                  </div>
                  <button type="button" onClick={() => setDetail(null)} aria-label="Close">
                    <X size={18} />
                  </button>
                </div>

                <div className="mt-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-sage">
                    Saved addresses ({detail.customer.addresses?.length || 0})
                  </p>
                  {(detail.customer.addresses || []).length === 0 ? (
                    <p className="mt-1 text-xs text-muted">No saved addresses.</p>
                  ) : (
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      {detail.customer.addresses.map((a) => (
                        <div key={a._id} className="border border-line bg-paper p-3 text-xs">
                          <p className="font-medium">
                            {a.label} {a.isDefault ? '· Default' : ''}
                          </p>
                          <p className="text-muted">
                            {a.street}, {a.city}, {a.state} {a.pincode}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-5 border-t border-line pt-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-sage">
                    Order history ({detail.orders?.length || 0})
                  </p>
                  {(detail.orders || []).length === 0 ? (
                    <p className="mt-1 text-xs text-muted">No orders placed yet.</p>
                  ) : (
                    <ul className="mt-2 divide-y divide-line text-xs">
                      {detail.orders.map((o) => (
                        <li key={o._id} className="flex items-center justify-between py-2.5">
                          <div>
                            <p className="font-medium text-ink">{o.orderNumber} · {o.status}</p>
                            <p className="text-muted">
                              {new Date(o.createdAt).toLocaleString()} · {o.paymentMethod} ({o.paymentStatus})
                            </p>
                          </div>
                          <span className="font-medium text-ink">{formatINR(o.totalAmount)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
