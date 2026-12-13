import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import { cancelOrder, getOrder } from '../api/ordersApi.js';
import { apiOrigin } from '../api/apiClient.js';
import { ErrorState } from '../components/ErrorState.jsx';
import { LoadingState } from '../components/LoadingState.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useNotify } from '../context/NotificationContext.jsx';
import { formatINR } from '../utils/currency.js';

const STEPS = [
  'Order Placed',
  'Confirmed',
  'Preparing',
  'Ready for Pickup',
  'Picked Up',
  'Out for Delivery',
  'Delivered',
];

export default function OrderTracking() {
  const { id } = useParams();
  const notify = useNotify();
  const navigate = useNavigate();
  const { addBatch } = useCart();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');

  function load() {
    setError('');
    getOrder(id)
      .then((data) => setOrder(data.order))
      .catch((err) => setError(err.message));
  }

  useEffect(() => {
    load();
    const socket = io(apiOrigin(), { transports: ['websocket', 'polling'] });
    socket.emit('join:order', id);
    socket.on('order:updated', (payload) => {
      if (payload?.orderId === id) {
        setOrder((current) =>
          current
            ? {
                ...current,
                status: payload.status || current.status,
                statusHistory: payload.statusHistory || current.statusHistory,
              }
            : current
        );
      }
    });
    return () => {
      socket.emit('leave:order', id);
      socket.disconnect();
    };
  }, [id]);

  async function cancel() {
    try {
      const data = await cancelOrder(id);
      setOrder(data.order);
      notify('Order cancelled. Stock was restored.');
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function reorder() {
    if (!order?.items?.length) return;
    const ok = await addBatch(
      order.items.map((item) => ({ productId: item.product, quantity: item.quantity })),
      'merge',
      `Order ${order.orderNumber}`
    );
    if (ok) navigate('/cart');
  }

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!order) return <LoadingState label="Loading order…" />;

  const stepIndex = STEPS.indexOf(order.status);
  const canCancel = ['Order Placed', 'Confirmed', 'Preparing'].includes(order.status);

  return (
    <div>
      <p className="kicker">{order.orderNumber}</p>
      <h1 className="font-serif text-4xl">{order.status}</h1>
      <p className="mt-2 text-sm text-muted">
        Live status updates arrive automatically over Socket.IO when the store desk updates your order.
      </p>

      {order.status === 'Cancelled' ? (
        <div className="panel mt-6 border-terracotta/50 bg-paper px-4 py-3 text-sm text-terracotta">
          This order was cancelled and inventory quantities were restored.
        </div>
      ) : (
        <ol className="mt-6 grid gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {STEPS.map((step, index) => (
            <li
              key={step}
              className={`border px-3 py-3 text-sm ${
                index <= stepIndex
                  ? 'border-forest bg-forest text-paper'
                  : 'border-line bg-card text-muted'
              }`}
            >
              {index + 1}. {step}
            </li>
          ))}
        </ol>
      )}

      {order.statusHistory?.length > 0 && (
        <div className="mt-8">
          <h2 className="font-serif text-2xl">Timeline</h2>
          <ul className="mt-3 space-y-2.5 text-sm">
            {order.statusHistory.map((entry, index) => (
              <li key={`${entry.status}-${index}`} className="border-l-2 border-sage pl-3">
                <p className="font-medium">{entry.status}</p>
                <p className="text-muted">
                  {new Date(entry.timestamp).toLocaleString()}
                  {entry.note ? ` · ${entry.note}` : ''}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-8 grid gap-6 md:grid-cols-[1fr_320px]">
        <ul className="panel divide-y divide-line px-4 text-sm">
          {order.items.map((item) => (
            <li key={`${item.product}-${item.name}`} className="flex justify-between py-3">
              <span>
                {item.name} · {item.unit} × {item.quantity}
              </span>
              <span className="font-medium">{formatINR(item.lineTotal)}</span>
            </li>
          ))}
        </ul>

        <div className="panel h-fit space-y-2 p-4 text-sm">
          <p className="font-serif text-xl">Receipt summary</p>
          <div className="flex justify-between text-muted">
            <span>Subtotal</span>
            <span>{formatINR(order.subtotal)}</span>
          </div>
          {order.couponDiscount > 0 && (
            <div className="flex justify-between text-sage">
              <span>Coupon ({order.couponCode})</span>
              <span>−{formatINR(order.couponDiscount)}</span>
            </div>
          )}
          <div className="flex justify-between text-muted">
            <span>Delivery</span>
            <span>{order.deliveryFee === 0 ? 'Included' : formatINR(order.deliveryFee)}</span>
          </div>
          <div className="flex justify-between border-t border-line pt-2 font-medium">
            <span>Total</span>
            <span>{formatINR(order.totalAmount)}</span>
          </div>
          <p className="border-t border-line pt-2 text-xs text-muted">
            Payment: {order.paymentMethod} ({order.paymentStatus})
            {order.paymentDetails?.transactionId ? ` · Ref ${order.paymentDetails.transactionId}` : ''}
          </p>
          {order.deliveryPartnerName && (
            <p className="text-xs text-forest">
              Delivery partner: <strong>{order.deliveryPartnerName}</strong>
              {order.deliveryPartnerPhone ? ` (${order.deliveryPartnerPhone})` : ''}
            </p>
          )}
          <p className="text-xs text-muted">
            {order.deliveryAddress?.street}, {order.deliveryAddress?.city} {order.deliveryAddress?.pincode}
          </p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        {canCancel && (
          <button type="button" className="btn-line text-terracotta" onClick={cancel}>
            Cancel order
          </button>
        )}
        <button type="button" className="btn-primary" onClick={reorder}>
          Reorder items
        </button>
        <Link to="/account/orders" className="btn-line">
          All orders
        </Link>
      </div>
    </div>
  );
}
