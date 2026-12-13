import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getMyOrders } from '../api/ordersApi.js';
import { EmptyState } from '../components/EmptyState.jsx';
import { ErrorState } from '../components/ErrorState.jsx';
import { LoadingState } from '../components/LoadingState.jsx';
import { formatINR } from '../utils/currency.js';

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  function load() {
    setLoading(true);
    setError('');
    getMyOrders().then((data) => setOrders(data.orders || [])).catch((err) => setError(err.message)).finally(() => setLoading(false));
  }

  useEffect(() => { load(); }, []);
  if (loading) return <LoadingState label="Loading orders…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (orders.length === 0) return <EmptyState title="No orders yet" text="When you check out, the receipt stays here." action="Start with the shop" to="/shop" />;

  return (
    <div>
      <h1 className="font-serif text-4xl">Orders</h1>
      <ul className="mt-5 divide-y divide-line border border-line bg-card">
        {orders.map((order) => (
          <li key={order._id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 text-sm">
            <div>
              <p className="font-medium">{order.orderNumber}</p>
              <p className="text-muted">{new Date(order.createdAt).toLocaleDateString()} · {order.status}</p>
            </div>
            <div className="flex items-center gap-4">
              <span>{formatINR(order.totalAmount)}</span>
              <Link to={`/orders/${order._id}`} className="underline">Track</Link>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
