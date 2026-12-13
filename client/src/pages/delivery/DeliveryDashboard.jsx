import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Package, Truck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { io } from 'socket.io-client';
import { apiOrigin } from '../../api/apiClient.js';
import { getDeliveryDashboard, toggleDeliveryAvailability } from '../../api/deliveryApi.js';
import { ErrorState } from '../../components/ErrorState.jsx';
import { LoadingState } from '../../components/LoadingState.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useNotify } from '../../context/NotificationContext.jsx';
import { formatINR } from '../../utils/currency.js';

export default function DeliveryDashboard() {
  const { setUser } = useAuth();
  const notify = useNotify();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toggling, setToggling] = useState(false);

  function load() {
    setLoading(true);
    setError('');
    getDeliveryDashboard()
      .then((data) => setStats(data.stats))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    const socket = io(apiOrigin(), { transports: ['websocket', 'polling'] });
    socket.on('order:updated', load);
    socket.on('order:created', load);
    return () => socket.disconnect();
  }, []);

  async function toggleStatus() {
    setToggling(true);
    try {
      const res = await toggleDeliveryAvailability(!stats.isAvailable);
      setStats((s) => ({ ...s, isAvailable: res.isAvailable }));
      setUser((u) => (u ? { ...u, isAvailable: res.isAvailable } : u));
      notify(res.isAvailable ? 'Availability set to Online.' : 'Availability set to Offline.');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setToggling(false);
    }
  }

  if (loading) return <LoadingState label="Loading delivery dashboard…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="kicker">Partner desk</p>
          <h1 className="font-serif text-4xl">Delivery dashboard</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={toggling}
            onClick={toggleStatus}
            className={stats.isAvailable ? 'btn-primary text-xs' : 'btn-line text-xs'}
          >
            {stats.isAvailable ? 'Online · Taking orders' : 'Offline · Go online'}
          </button>
          <Link to="/delivery/available" className="btn-line text-xs">
            Available pool ({stats.availablePoolCount})
          </Link>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Today assigned" value={stats.todayAssigned} />
        <Stat label="Pending pickup" value={stats.pendingDeliveries} />
        <Stat label="Accepted orders" value={stats.acceptedOrders} />
        <Stat label="Active deliveries" value={stats.activeDeliveries} highlight />
        <Stat label="Completed" value={stats.completedCount} />
        <Stat label="Cancelled" value={stats.cancelledCount} />
        <Stat label="Today's earnings" value={formatINR(stats.todayEarnings)} />
        <Stat label="Completion rate" value={`${stats.completionRate}%`} />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Link to="/delivery/available" className="panel flex items-center justify-between p-4 hover:border-sage">
          <span className="flex items-center gap-2.5 text-sm font-medium">
            <Package size={17} className="text-forest" /> Available orders ({stats.availablePoolCount})
          </span>
          <ArrowRight size={15} className="text-muted" />
        </Link>
        <Link to="/delivery/active" className="panel flex items-center justify-between p-4 hover:border-sage">
          <span className="flex items-center gap-2.5 text-sm font-medium">
            <Truck size={17} className="text-terracotta" /> Active deliveries ({stats.activeDeliveries})
          </span>
          <ArrowRight size={15} className="text-muted" />
        </Link>
        <Link to="/delivery/earnings" className="panel flex items-center justify-between p-4 hover:border-sage">
          <span className="flex items-center gap-2.5 text-sm font-medium">
            <CheckCircle2 size={17} className="text-sage" /> Monthly payout {formatINR(stats.monthlyEarnings)}
          </span>
          <ArrowRight size={15} className="text-muted" />
        </Link>
      </div>

      <section className="panel p-5">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-serif text-2xl">Recent delivery activity</h2>
          <Link to="/delivery/orders" className="text-xs text-forest underline">
            All my orders
          </Link>
        </div>
        {stats.recentActivity?.length === 0 ? (
          <p className="mt-3 text-sm text-muted">
            No deliveries assigned yet. Check Available Orders to claim ready pickups.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-line text-sm">
            {stats.recentActivity.map((o) => (
              <li key={o._id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <Link to={`/delivery/orders/${o._id}`} className="font-medium hover:underline">
                    {o.orderNumber} · {o.status}
                  </Link>
                  <p className="text-xs text-muted">
                    {o.deliveryAddress?.city} {o.deliveryAddress?.pincode} · {new Date(o.updatedAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-sage">Payout {formatINR(o.deliveryPayout || 30)}</span>
                  <Link to={`/delivery/orders/${o._id}`} className="btn-line px-3 py-1 text-xs">
                    Open
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value, highlight = false }) {
  return (
    <div className="panel p-4">
      <p className="text-[11px] uppercase tracking-wide text-sage">{label}</p>
      <p className={`mt-1.5 font-serif text-3xl ${highlight ? 'text-terracotta' : ''}`}>{value}</p>
    </div>
  );
}
