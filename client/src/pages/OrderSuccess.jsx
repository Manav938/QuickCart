import { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { getOrder } from '../api/ordersApi.js';
import { ErrorState } from '../components/ErrorState.jsx';
import { LoadingState } from '../components/LoadingState.jsx';
import { formatINR } from '../utils/currency.js';

export default function OrderSuccess() {
  const { id } = useParams();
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
  }, [id]);

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!order) return <LoadingState label="Confirming your order…" />;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="panel p-6 sm:p-8">
        <div className="flex items-center gap-2 text-forest">
          <CheckCircle2 size={22} />
          <span className="kicker">Order confirmed</span>
        </div>
        <h1 className="mt-2 font-serif text-4xl">Your order is in.</h1>
        <p className="mt-2 text-sm text-muted">
          Order <strong className="text-ink">{order.orderNumber}</strong> · Placed on{' '}
          {new Date(order.createdAt).toLocaleString()}
        </p>

        <ul className="mt-6 divide-y divide-line border-t border-line text-sm">
          {order.items.map((item) => (
            <li key={`${item.product}-${item.name}`} className="flex justify-between py-3">
              <span>
                {item.name} <span className="text-muted">({item.unit})</span> × {item.quantity}
              </span>
              <span className="font-medium">{formatINR(item.lineTotal)}</span>
            </li>
          ))}
        </ul>

        <dl className="mt-4 space-y-1.5 border-t border-line pt-4 text-sm">
          <div className="flex justify-between text-muted">
            <dt>Subtotal</dt>
            <dd>{formatINR(order.subtotal)}</dd>
          </div>
          {order.couponDiscount > 0 && (
            <div className="flex justify-between text-sage">
              <dt>Coupon ({order.couponCode})</dt>
              <dd>−{formatINR(order.couponDiscount)}</dd>
            </div>
          )}
          <div className="flex justify-between text-muted">
            <dt>Delivery fee</dt>
            <dd>{order.deliveryFee === 0 ? 'Included' : formatINR(order.deliveryFee)}</dd>
          </div>
          <div className="flex justify-between border-t border-line pt-2 text-base font-medium">
            <dt>Total paid / due</dt>
            <dd>{formatINR(order.totalAmount)}</dd>
          </div>
        </dl>

        <div className="mt-6 border-t border-line pt-4 text-sm text-muted">
          <p>
            <strong className="text-ink">Delivering to:</strong> {order.customerName} ({order.phone}) —{' '}
            {order.deliveryAddress?.street}, {order.deliveryAddress?.city} {order.deliveryAddress?.pincode}
          </p>
          <p className="mt-1">
            <strong className="text-ink">Payment:</strong> {order.paymentMethod} · {order.paymentStatus}
            {order.paymentDetails?.transactionId ? ` (Ref: ${order.paymentDetails.transactionId})` : ''}
          </p>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link to={`/orders/${order._id}`} className="btn-primary">
            Track order status
          </Link>
          <Link to="/shop" className="btn-line">
            Continue shopping
          </Link>
        </div>
      </div>
    </div>
  );
}
