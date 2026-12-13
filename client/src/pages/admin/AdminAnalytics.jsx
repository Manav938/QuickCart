import { useEffect, useState } from 'react';
import { getStats } from '../../api/adminApi.js';
import { HorizontalBarList, RevenueBarChart } from '../../components/admin/AdminCharts.jsx';
import { ErrorState } from '../../components/ErrorState.jsx';
import { LoadingState } from '../../components/LoadingState.jsx';
import { formatINR } from '../../utils/currency.js';

export default function AdminAnalytics() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  function load() {
    setLoading(true);
    setError('');
    getStats()
      .then((s) => setStats(s.stats))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
  }, []);

  if (loading) return <LoadingState label="Calculating store analytics…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const statusItems = Object.entries(stats.statusCounts || {}).map(([status, count]) => ({
    status,
    count,
  }));

  return (
    <div className="space-y-8">
      <div>
        <p className="kicker">Reporting</p>
        <h1 className="font-serif text-4xl">Reports &amp; analytics</h1>
        <p className="mt-1 text-sm text-muted">
          Computed live from persisted orders, inventory, and customer accounts in MongoDB.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="panel p-4">
          <p className="text-xs uppercase tracking-wide text-sage">Total sales (non-cancelled)</p>
          <p className="mt-2 font-serif text-3xl">{formatINR(stats.totalRevenue)}</p>
          <p className="mt-1 text-xs text-muted">{stats.nonCancelledOrders} valid orders</p>
        </div>
        <div className="panel p-4">
          <p className="text-xs uppercase tracking-wide text-sage">Weekly revenue (7d)</p>
          <p className="mt-2 font-serif text-3xl">{formatINR(stats.weeklyRevenue)}</p>
          <p className="mt-1 text-xs text-muted">Rolling last 7 days</p>
        </div>
        <div className="panel p-4">
          <p className="text-xs uppercase tracking-wide text-sage">Monthly revenue (MTD)</p>
          <p className="mt-2 font-serif text-3xl">{formatINR(stats.monthlyRevenue)}</p>
          <p className="mt-1 text-xs text-muted">Average order {formatINR(stats.averageOrderValue)}</p>
        </div>
        <div className="panel p-4">
          <p className="text-xs uppercase tracking-wide text-sage">Inventory health</p>
          <p className="mt-2 font-serif text-3xl">
            {stats.activeProducts} / {stats.totalProducts}
          </p>
          <p className="mt-1 text-xs text-muted">
            {stats.lowStockCount} low · {stats.outOfStockCount} out of stock
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="panel p-5">
          <h2 className="font-serif text-2xl">Daily revenue</h2>
          <div className="mt-4">
            <RevenueBarChart data={stats.salesOverTime || []} labelKey="date" />
          </div>
        </section>

        <section className="panel p-5">
          <h2 className="font-serif text-2xl">Monthly revenue</h2>
          <div className="mt-4">
            <RevenueBarChart data={stats.monthlySales || []} labelKey="month" />
          </div>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="panel p-5">
          <h2 className="font-serif text-2xl">Revenue by category</h2>
          <div className="mt-4">
            <HorizontalBarList
              items={stats.categoryBreakdown || []}
              labelKey="category"
              valueKey="revenue"
              formatValue={(val, item) => `${formatINR(val)} (${item.units} units)`}
            />
          </div>
        </section>

        <section className="panel p-5">
          <h2 className="font-serif text-2xl">Order statistics</h2>
          <div className="mt-4">
            <HorizontalBarList items={statusItems} labelKey="status" valueKey="count" />
          </div>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="panel p-5">
          <h2 className="font-serif text-2xl">Best-selling products</h2>
          <div className="mt-4">
            <HorizontalBarList
              items={stats.topSellingProducts || []}
              labelKey="name"
              valueKey="unitsSold"
              formatValue={(val, item) => `${val} sold · ${formatINR(item.revenue)}`}
            />
          </div>
        </section>

        <section className="panel p-5">
          <h2 className="font-serif text-2xl">Customer growth by month</h2>
          <div className="mt-4">
            <HorizontalBarList
              items={stats.customerGrowth || []}
              labelKey="month"
              valueKey="count"
              formatValue={(val) => `${val} new customer${val === 1 ? '' : 's'}`}
            />
          </div>
        </section>
      </div>
    </div>
  );
}
