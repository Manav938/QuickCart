import { useEffect, useState } from 'react';
import { AlertTriangle, Bell, ClipboardList } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getAdminNotifications } from '../../api/adminApi.js';
import { EmptyState } from '../../components/EmptyState.jsx';
import { ErrorState } from '../../components/ErrorState.jsx';
import { LoadingState } from '../../components/LoadingState.jsx';

export default function AdminNotifications() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  function load() {
    setLoading(true);
    setError('');
    getAdminNotifications()
      .then((d) => setItems(d.notifications || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
  }, []);

  if (loading) return <LoadingState label="Loading alerts…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="kicker">Feed</p>
          <h1 className="font-serif text-4xl">Notifications</h1>
        </div>
        <button type="button" onClick={load} className="btn-line text-xs">
          Refresh feed
        </button>
      </div>

      {items.length === 0 ? (
        <EmptyState title="All clear" text="No stock alerts or recent order events." />
      ) : (
        <ul className="panel divide-y divide-line">
          {items.map((n) => {
            const isStock = n.kind === 'low_stock' || n.kind === 'out_of_stock';
            return (
              <li key={n.id} className="flex flex-wrap items-center justify-between gap-4 p-4 text-sm">
                <div className="flex items-start gap-3">
                  {isStock ? (
                    <AlertTriangle size={17} className="mt-0.5 text-terracotta" />
                  ) : n.kind === 'order' ? (
                    <ClipboardList size={17} className="mt-0.5 text-forest" />
                  ) : (
                    <Bell size={17} className="mt-0.5 text-muted" />
                  )}
                  <div>
                    <p className="font-medium">{n.title}</p>
                    <p className="text-xs text-muted">
                      {n.detail} · {new Date(n.timestamp).toLocaleString()}
                    </p>
                  </div>
                </div>
                <Link to={n.link} className="btn-line px-3 py-1.5 text-xs">
                  Open
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
