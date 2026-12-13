import { useEffect, useState } from 'react';
import { MapPin, Package } from 'lucide-react';
import { Link } from 'react-router-dom';
import { io } from 'socket.io-client';
import { apiOrigin } from '../../api/apiClient.js';
import {
  acceptDeliveryOrder,
  listDeliveryOrders,
  rejectDeliveryOrder,
} from '../../api/deliveryApi.js';
import { EmptyState } from '../../components/EmptyState.jsx';
import { ErrorState } from '../../components/ErrorState.jsx';
import { LoadingState } from '../../components/LoadingState.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useNotify } from '../../context/NotificationContext.jsx';
import { formatINR } from '../../utils/currency.js';

const TITLES = {
  available: ['Dispatch pool', 'Available orders'],
  assigned: ['Current queue', 'My assigned orders'],
  active: ['On the road', 'Active deliveries'],
  completed: ['Finished', 'Completed deliveries'],
  history: ['Archive', 'Delivery history'],
};

export default function DeliveryOrders({ scope = 'assigned' }) {
  const { user } = useAuth();
  const notify = useNotify();
  const [orders, setOrders] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const [kicker, heading] = TITLES[scope] || TITLES.assigned;

  function load() {
    setLoading(true);
    setError('');
    listDeliveryOrders({ scope, search })
      .then((d) => setOrders(d.orders || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    const timer = setTimeout(load, 150);
    return () => clearTimeout(timer);
  }, [scope, search]);

  useEffect(() => {
    const socket = io(apiOrigin(), { transports: ['websocket', 'polling'] });
    socket.on('order:updated', load);
    socket.on('order:created', load);
    return () => socket.disconnect();
  }, [scope]);

  async function accept(order) {
    setBusyId(order._id);
    try {
      await acceptDeliveryOrder(order._id);
      notify(`Accepted order ${order.orderNumber}.`);
      load();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function reject(order) {
    setBusyId(order._id);
    try {
      await rejectDeliveryOrder(order._id);
      notify(`Declined assignment ${order.orderNumber}.`);
      load();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="kicker">{kicker}</p>
        <h1 className="font-serif text-4xl">{heading}</h1>
      </div>

      <input
        className="field max-w-md"
        placeholder="Search order #, customer name, or pincode…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      {loading && <LoadingState label="Loading orders…" />}
      {error && <ErrorState message={error} onRetry={load} />}
      {!loading && !error && orders.length === 0 && (
        <EmptyState
          title="No orders in this view"
          text={
            scope === 'available'
              ? 'Orders marked Ready for Pickup without an assigned partner appear here.'
              : 'Orders assigned to you will show up here automatically.'
          }
        />
      )}

      {!loading && !error && orders.length > 0 && (
        <div className="space-y-3">
          {orders.map((order) => {
            const isAssignedToMe = order.assignedDeliveryPartner === user?._id;
            const canRespond =
              ['Order Placed', 'Confirmed', 'Preparing', 'Ready for Pickup'].includes(order.status) &&
              (!order.assignedDeliveryPartner || (isAssignedToMe && !order.deliveryAccepted));

            return (
              <article key={order._id} className="panel p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-ink">{order.orderNumber}</span>
                      <span className="bg-forest px-2 py-0.5 text-[11px] text-paper">{order.status}</span>
                      {order.deliveryAccepted && (
                        <span className="border border-sage px-2 py-0.5 text-[11px] text-sage">Accepted</span>
                      )}
                    </div>
                    <p className="mt-1.5 flex items-center gap-1.5 text-sm">
                      <MapPin size={14} className="shrink-0 text-terracotta" />
                      <span>
                        {order.customerName} · {order.deliveryAddress?.street}, {order.deliveryAddress?.city}{' '}
                        {order.deliveryAddress?.pincode}
                      </span>
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                      <Package size={13} />
                      <span>
                        {order.items.length} item(s) · {order.paymentMethod} ({order.paymentStatus}) · Payout{' '}
                        <strong className="text-forest">{formatINR(order.deliveryPayout || 30)}</strong>
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {canRespond && (
                      <button
                        type="button"
                        disabled={busyId === order._id}
                        onClick={() => accept(order)}
                        className="btn-primary px-3 py-2 text-xs"
                      >
                        Accept order
                      </button>
                    )}
                    {isAssignedToMe &&
                      !order.deliveryAccepted &&
                      ['Order Placed', 'Confirmed', 'Preparing', 'Ready for Pickup'].includes(order.status) && (
                        <button
                          type="button"
                          disabled={busyId === order._id}
                          onClick={() => reject(order)}
                          className="btn-line px-3 py-2 text-xs text-terracotta"
                        >
                          Reject
                        </button>
                      )}
                    <Link to={`/delivery/orders/${order._id}`} className="btn-line px-3 py-2 text-xs">
                      Manage delivery
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
