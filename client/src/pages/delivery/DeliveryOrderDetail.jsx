import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  MapPin,
  PackageCheck,
  Phone,
  Store,
  Truck,
  XCircle,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import { apiOrigin } from '../../api/apiClient.js';
import {
  acceptDeliveryOrder,
  getDeliveryOrder,
  rejectDeliveryOrder,
  updateDeliveryOrderStatus,
} from '../../api/deliveryApi.js';
import { ConfirmDialog } from '../../components/admin/ConfirmDialog.jsx';
import { ErrorState } from '../../components/ErrorState.jsx';
import { LoadingState } from '../../components/LoadingState.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useNotify } from '../../context/NotificationContext.jsx';
import { formatINR } from '../../utils/currency.js';

const DELIVERY_STEPS = ['Ready for Pickup', 'Picked Up', 'Out for Delivery', 'Delivered'];

export default function DeliveryOrderDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const notify = useNotify();
  const navigate = useNavigate();

  const [order, setOrder] = useState(null);
  const [pickupStore, setPickupStore] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);

  function load() {
    setLoading(true);
    setError('');
    getDeliveryOrder(id)
      .then((d) => {
        setOrder(d.order);
        setPickupStore(d.pickupStore);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    const socket = io(apiOrigin(), { transports: ['websocket', 'polling'] });
    socket.emit('join:order', id);
    socket.on('order:updated', (payload) => {
      if (payload?.orderId === id) load();
    });
    return () => {
      socket.emit('leave:order', id);
      socket.disconnect();
    };
  }, [id]);

  async function doAccept() {
    setBusy(true);
    try {
      const data = await acceptDeliveryOrder(order._id);
      setOrder(data.order);
      notify('Assignment accepted.');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function doReject() {
    setBusy(true);
    try {
      await rejectDeliveryOrder(order._id, 'Declined by delivery partner');
      notify('Assignment rejected and returned to dispatch pool.');
      setConfirmAction(null);
      navigate('/delivery/orders');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function advance(nextStatus) {
    setBusy(true);
    try {
      const data = await updateDeliveryOrderStatus(order._id, nextStatus);
      setOrder(data.order);
      setConfirmAction(null);
      notify(`Order marked "${nextStatus}".`);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingState label="Loading delivery details…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!order) return null;

  const isMine = order.assignedDeliveryPartner === user?._id || user?.role === 'admin';
  const stepIdx = DELIVERY_STEPS.indexOf(order.status);
  const canAccept =
    ['Order Placed', 'Confirmed', 'Preparing', 'Ready for Pickup'].includes(order.status) &&
    (!order.assignedDeliveryPartner || (isMine && !order.deliveryAccepted));
  const canReject =
    isMine &&
    ['Order Placed', 'Confirmed', 'Preparing', 'Ready for Pickup'].includes(order.status);

  const pickupQuery = encodeURIComponent(pickupStore?.address || 'Pune 411004');
  const dropQuery = encodeURIComponent(
    `${order.deliveryAddress?.street || ''}, ${order.deliveryAddress?.city || ''} ${order.deliveryAddress?.pincode || ''}`
  );
  const pickupMapUrl = `https://www.google.com/maps/search/?api=1&query=${pickupQuery}`;
  const dropMapUrl = `https://www.google.com/maps/dir/?api=1&origin=${pickupQuery}&destination=${dropQuery}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/delivery/orders" className="text-xs text-muted hover:underline">
            ← Back to orders
          </Link>
          <p className="kicker mt-2">{order.orderNumber}</p>
          <h1 className="font-serif text-4xl">{order.status}</h1>
        </div>
        <div className="text-right">
          <p className="text-xs text-muted">Order total</p>
          <p className="font-serif text-3xl">{formatINR(order.totalAmount)}</p>
          <p className="text-xs text-forest">Your payout: {formatINR(order.deliveryPayout || 30)}</p>
        </div>
      </div>

      {order.status !== 'Cancelled' && (
        <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {DELIVERY_STEPS.map((step, i) => (
            <li
              key={step}
              className={`border px-3 py-2.5 text-xs ${
                i <= stepIdx ? 'border-forest bg-forest text-paper' : 'border-line bg-card text-muted'
              }`}
            >
              {i + 1}. {step}
            </li>
          ))}
        </ol>
      )}

      <div className="panel space-y-3 p-4 sm:p-5">
        <p className="text-xs font-medium uppercase tracking-wide text-sage">Delivery actions</p>
        <div className="flex flex-wrap gap-3">
          {canAccept && (
            <button type="button" className="btn-primary flex-1 sm:flex-none" disabled={busy} onClick={doAccept}>
              <CheckCircle2 size={16} /> Accept Order
            </button>
          )}
          {canReject && (
            <button
              type="button"
              className="btn-line flex-1 text-terracotta sm:flex-none"
              disabled={busy}
              onClick={() => setConfirmAction('reject')}
            >
              <XCircle size={16} /> Reject Order
            </button>
          )}
          {isMine && order.status === 'Ready for Pickup' && (
            <button
              type="button"
              className="btn-primary flex-1 sm:flex-none"
              disabled={busy}
              onClick={() => advance('Picked Up')}
            >
              <PackageCheck size={16} /> Confirm Pickup
            </button>
          )}
          {isMine && order.status === 'Picked Up' && (
            <button
              type="button"
              className="btn-primary flex-1 sm:flex-none"
              disabled={busy}
              onClick={() => advance('Out for Delivery')}
            >
              <Truck size={16} /> Start Delivery
            </button>
          )}
          {isMine && order.status === 'Out for Delivery' && (
            <button
              type="button"
              className="btn-primary flex-1 sm:flex-none"
              disabled={busy}
              onClick={() => setConfirmAction('deliver')}
            >
              <CheckCircle2 size={16} /> Mark as Delivered
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="panel space-y-3 p-5 text-sm">
          <p className="flex items-center gap-2 font-medium text-forest">
            <Store size={16} /> Pickup location
          </p>
          <p className="font-medium">{pickupStore?.name || 'QuickCart Store'}</p>
          <p className="text-xs text-muted">{pickupStore?.address}</p>
          {pickupStore?.phone && (
            <a href={`tel:${pickupStore.phone}`} className="inline-flex items-center gap-1.5 text-xs text-forest underline">
              <Phone size={12} /> {pickupStore.phone}
            </a>
          )}
          <div className="pt-2">
            <a
              href={pickupMapUrl}
              target="_blank"
              rel="noreferrer"
              className="btn-line w-full text-xs"
            >
              <ExternalLink size={13} /> Open pickup on map
            </a>
          </div>
        </section>

        <section className="panel space-y-3 p-5 text-sm">
          <p className="flex items-center gap-2 font-medium text-terracotta">
            <MapPin size={16} /> Customer delivery location
          </p>
          <p className="font-medium">{order.customerName}</p>
          <p className="text-xs text-muted">
            {order.deliveryAddress?.street}
            {order.deliveryAddress?.landmark ? `, ${order.deliveryAddress.landmark}` : ''},{' '}
            {order.deliveryAddress?.city}, {order.deliveryAddress?.state} {order.deliveryAddress?.pincode}
          </p>
          {order.deliveryInstructions && (
            <p className="border border-line bg-paper p-2 text-xs text-ink">
              Note: {order.deliveryInstructions}
            </p>
          )}
          {isMine && order.phone && (
            <a href={`tel:${order.phone}`} className="inline-flex items-center gap-1.5 text-xs text-forest underline">
              <Phone size={12} /> Call {order.phone}
            </a>
          )}
          <div className="pt-2">
            <a
              href={dropMapUrl}
              target="_blank"
              rel="noreferrer"
              className="btn-primary w-full text-xs"
            >
              <ExternalLink size={13} /> Open delivery directions
            </a>
          </div>
        </section>
      </div>

      <section className="panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3 text-sm">
          <h2 className="font-serif text-2xl">Ordered products ({order.items.length})</h2>
          <span className="text-xs text-muted">
            {order.paymentMethod} · <strong>{order.paymentStatus}</strong>
          </span>
        </div>
        <ul className="divide-y divide-line text-sm">
          {order.items.map((item) => (
            <li key={`${item.product}-${item.name}`} className="flex justify-between py-3">
              <span>
                {item.name} <span className="text-muted">({item.unit})</span> × {item.quantity}
              </span>
              <span className="font-medium">{formatINR(item.lineTotal)}</span>
            </li>
          ))}
        </ul>
      </section>

      <ConfirmDialog
        open={confirmAction === 'reject'}
        title="Reject this delivery assignment?"
        message="The order will be unassigned and returned to the store dispatch pool."
        confirmLabel="Reject assignment"
        busy={busy}
        onConfirm={doReject}
        onCancel={() => setConfirmAction(null)}
      />

      <ConfirmDialog
        open={confirmAction === 'deliver'}
        title="Confirm order delivered?"
        message={
          order.paymentStatus !== 'Paid'
            ? `Collect ${formatINR(order.totalAmount)} (${order.paymentMethod}) before marking this order Delivered.`
            : 'This marks the order Delivered and settles your delivery payout.'
        }
        confirmLabel="Mark Delivered"
        danger={false}
        busy={busy}
        onConfirm={() => advance('Delivered')}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}
