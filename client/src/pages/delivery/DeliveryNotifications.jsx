import { useEffect, useState } from 'react';
import { AlertCircle, Bell, Megaphone, Package } from 'lucide-react';
import { Link } from 'react-router-dom';
import { io } from 'socket.io-client';
import { apiOrigin } from '../../api/apiClient.js';
import { getDeliveryNotifications } from '../../api/deliveryApi.js';
import { EmptyState } from '../../components/EmptyState.jsx';
import { ErrorState } from '../../components/ErrorState.jsx';
import { LoadingState } from '../../components/LoadingState.jsx';

export default function DeliveryNotifications() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  function load() {
    setLoading(true);
    setError('');
    getDeliveryNotifications()
      .then((d) => setItems(d.notifications || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    const socket = io(apiOrigin(), { transports: ['websocket', 'polling'] });
    socket.on('order:created', load);
    socket.on('order:updated', load);
    return () => socket.disconnect();
  }, []);

  if (loading) return <LoadingState label="Loading notifications…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="kicker">Live alerts</p>
          <h1 className="font-serif text-4xl">Notifications</h1>
        </div>
        <button type="button" onClick={load} className="btn-line text-xs">
          Refresh
        </button>
      </div>

      {items.length === 0 ? (
        <EmptyState title="No alerts yet" text="New order assignments, pickup reminders, and updates appear here." />
      ) : (
        <ul className="panel divide-y divide-line">
          {items.map((n) => (
            <li key={n.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
              <div className="flex items-start gap-3">
                {n.kind === 'announcement' ? (
                  <Megaphone size={17} className="mt-0.5 text-forest" />
                ) : n.kind === 'cancelled' ? (
                  <AlertCircle size={17} className="mt-0.5 text-terracotta" />
                ) : n.kind === 'available' ? (
                  <Package size={17} className="mt-0.5 text-sage" />
                ) : (
                  <Bell size={17} className="mt-0.5 text-forest" />
                )}
                <div>
                  <p className="font-medium">{n.title}</p>
                  <p className="text-xs text-muted">
                    {n.detail} · {new Date(n.timestamp).toLocaleString()}
                  </p>
                </div>
              </div>
              <Link to={n.link} className="btn-line px-3 py-1.5 text-xs">
                View
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
