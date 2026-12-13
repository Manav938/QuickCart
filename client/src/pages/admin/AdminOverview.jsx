import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getStats } from '../../api/adminApi.js';
import { HorizontalBarList, RevenueBarChart } from '../../components/admin/AdminCharts.jsx';
import { ErrorState } from '../../components/ErrorState.jsx';
import { LoadingState } from '../../components/LoadingState.jsx';
import { formatINR } from '../../utils/currency.js';

export default function AdminOverview() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  function load() {
    setLoading(true);
    setError('');
    getStats()
      .then((data) => setStats(data.stats))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
  }, []);

  if (loading) return <LoadingState label="Loading store overview…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const statusItems = Object.entries(stats.statusCounts || {}).map(([status, count]) => ({
    status,
    count,
  }));

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="kicker">Store desk</p>
          <h1 className="font-serif text-4xl">Dashboard</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/admin/products" className="btn-line text-xs">
            Manage catalog
          </Link>
          <Link to="/admin/orders" className="btn-primary text-xs">
            Review orders
          </Link>
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Metric
          label="Total revenue"
          value={formatINR(stats.totalRevenue)}
          sub={`Weekly: ${formatINR(stats.weeklyRevenue)} · Monthly: ${formatINR(stats.monthlyRevenue)}`}
        />
        <Metric
          label="Total orders"
          value={stats.totalOrders}
          sub={`${stats.pendingOrdersCount} pending · ${stats.completedOrdersCount} completed`}
        />
        <Metric
          label="Total customers"
          value={stats.customersCount}
          sub={`Avg order ${formatINR(stats.averageOrderValue)}`}
        />
        <Metric
          label="Total products"
          value={stats.totalProducts}
          sub={`${stats.activeProducts} active · ${stats.lowStockCount + stats.outOfStockCount} stock alerts`}
          alert={stats.lowStockCount + stats.outOfStockCount > 0}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="panel p-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-serif text-2xl">Sales &amp; revenue</h2>
            <Link to="/admin/analytics" className="text-xs text-forest underline">
              Full report
            </Link>
          </div>
          <div className="mt-4">
            <RevenueBarChart data={stats.salesOverTime || []} labelKey="date" />
          </div>
        </section>

        <section className="panel p-5">
          <h2 className="font-serif text-2xl">Order statistics</h2>
          <div className="mt-4">
            <HorizontalBarList items={statusItems} labelKey="status" valueKey="count" />
          </div>
        </section>
      </div>

      {(stats.outOfStockProducts?.length > 0 || stats.lowStockProducts?.length > 0) && (
        <section className="panel border-terracotta/50 p-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="flex items-center gap-2 font-serif text-2xl text-terracotta">
              <AlertTriangle size={18} /> Low &amp; out-of-stock products
            </h2>
            <Link to="/admin/inventory" className="text-xs text-forest underline">
              Restock in Inventory
            </Link>
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {[...(stats.outOfStockProducts || []), ...(stats.lowStockProducts || [])]
              .slice(0, 6)
              .map((p) => (
                <div key={p._id} className="flex items-center justify-between border border-line bg-paper px-3 py-2 text-sm">
                  <span className="truncate pr-2">{p.name}</span>
                  <span className="shrink-0 font-medium text-terracotta">
                    {p.stock === 0 ? 'Out of stock' : `${p.stock} left`}
                  </span>
                </div>
              ))}
          </div>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.35fr_0.65fr]">
        <section className="panel p-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-serif text-2xl">Recent orders</h2>
            <Link to="/admin/orders" className="text-xs text-forest underline">
              All orders
            </Link>
          </div>
          {stats.recentOrders?.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No orders placed yet.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="py-2 pr-4">Order</th>
                    <th className="py-2 pr-4">Customer</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4">Date</th>
                    <th className="py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {stats.recentOrders.map((o) => (
                    <tr key={o._id}>
                      <td className="py-2.5 pr-4 font-medium">{o.orderNumber}</td>
                      <td className="py-2.5 pr-4">{o.customerName}</td>
                      <td className="py-2.5 pr-4 text-xs">{o.status}</td>
                      <td className="py-2.5 pr-4 text-xs text-muted">
                        {new Date(o.createdAt).toLocaleDateString()}
                      </td>
                      <td className="py-2.5 text-right font-medium">{formatINR(o.totalAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="panel p-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-serif text-2xl">Customer activity</h2>
            <Link to="/admin/customers" className="text-xs text-forest underline">
              Customers
            </Link>
          </div>
          {stats.recentCustomerActivity?.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No customer activity yet.</p>
          ) : (
            <ul className="mt-4 divide-y divide-line text-xs">
              {stats.recentCustomerActivity.map((act, idx) => (
                <li key={`${act.type}-${idx}`} className="py-2.5">
                  <p className="font-medium text-ink">{act.title}</p>
                  <p className="text-muted">
                    {act.detail} · {new Date(act.timestamp).toLocaleDateString()}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function Metric({ label, value, sub, alert = false }) {
  return (
    <div className="panel p-4">
      <p className="text-xs uppercase tracking-wide text-sage">{label}</p>
      <p className={`mt-2 font-serif text-3xl ${alert ? 'text-terracotta' : ''}`}>{value}</p>
      <p className="mt-1 text-xs text-muted">{sub}</p>
    </div>
  );
}
