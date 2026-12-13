import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getDeliveryEarnings } from '../../api/deliveryApi.js';
import { EmptyState } from '../../components/EmptyState.jsx';
import { ErrorState } from '../../components/ErrorState.jsx';
import { LoadingState } from '../../components/LoadingState.jsx';
import { formatINR } from '../../utils/currency.js';

export default function DeliveryEarnings() {
  const [earnings, setEarnings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  function load() {
    setLoading(true);
    setError('');
    getDeliveryEarnings()
      .then((d) => setEarnings(d.earnings))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
  }, []);

  if (loading) return <LoadingState label="Calculating delivery earnings…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <div>
        <p className="kicker">Payouts</p>
        <h1 className="font-serif text-4xl">Earnings &amp; settlements</h1>
        <p className="mt-1 text-sm text-muted">
          Calculated directly from completed and active deliveries in MongoDB.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="panel p-4">
          <p className="text-xs uppercase tracking-wide text-sage">Today</p>
          <p className="mt-2 font-serif text-3xl">{formatINR(earnings.today)}</p>
        </div>
        <div className="panel p-4">
          <p className="text-xs uppercase tracking-wide text-sage">Weekly (7d)</p>
          <p className="mt-2 font-serif text-3xl">{formatINR(earnings.weekly)}</p>
        </div>
        <div className="panel p-4">
          <p className="text-xs uppercase tracking-wide text-sage">Monthly (MTD)</p>
          <p className="mt-2 font-serif text-3xl">{formatINR(earnings.monthly)}</p>
        </div>
        <div className="panel p-4">
          <p className="text-xs uppercase tracking-wide text-sage">Completed</p>
          <p className="mt-2 font-serif text-3xl">{earnings.completedCount}</p>
          <p className="text-xs text-muted">Total {formatINR(earnings.total)}</p>
        </div>
      </div>

      {earnings.orders.length === 0 ? (
        <EmptyState
          title="No delivery payouts yet"
          text="Completed and picked-up orders will appear here with their settlement status."
          action="Check available orders"
          to="/delivery/available"
        />
      ) : (
        <div className="panel overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-paper text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Area</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Payout</th>
                <th className="px-4 py-3 text-right">Settlement</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {earnings.orders.map((o) => (
                <tr key={o._id}>
                  <td className="px-4 py-3">
                    <Link to={`/delivery/orders/${o._id}`} className="font-medium hover:underline">
                      {o.orderNumber}
                    </Link>
                    <p className="text-xs text-muted">{new Date(o.date).toLocaleDateString()}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted">
                    {o.city} {o.pincode}
                  </td>
                  <td className="px-4 py-3 text-xs">{o.status}</td>
                  <td className="px-4 py-3 font-medium text-forest">{formatINR(o.deliveryPayout)}</td>
                  <td className="px-4 py-3 text-right text-xs">
                    <span
                      className={
                        o.deliveryPayoutStatus === 'Settled'
                          ? 'bg-forest px-2 py-0.5 text-paper'
                          : 'border border-line px-2 py-0.5 text-muted'
                      }
                    >
                      {o.deliveryPayoutStatus}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
