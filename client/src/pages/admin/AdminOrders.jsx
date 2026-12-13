import { useEffect, useState } from 'react';
import { Eye, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import {
  assignDeliveryPartner,
  listDeliveryPartners,
  listOrders,
  updateOrderStatus,
} from '../../api/adminApi.js';
import { ConfirmDialog } from '../../components/admin/ConfirmDialog.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { ErrorState } from '../../components/ErrorState.jsx';
import { LoadingState } from '../../components/LoadingState.jsx';
import { useNotify } from '../../context/NotificationContext.jsx';
import { formatINR } from '../../utils/currency.js';

const STATUSES = [
  'All',
  'Order Placed',
  'Confirmed',
  'Preparing',
  'Ready for Pickup',
  'Picked Up',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];
const EDIT_STATUSES = STATUSES.slice(1);

export default function AdminOrders() {
  const notify = useNotify();
  const [params] = useSearchParams();
  const [orders, setOrders] = useState([]);
  const [partners, setPartners] = useState([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState(params.get('search') || '');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [statusNote, setStatusNote] = useState('');
  const [pendingCancel, setPendingCancel] = useState(null);

  function load() {
    setLoading(true);
    setError('');
    Promise.all([
      listOrders({ status: statusFilter, search, from: fromDate, to: toDate }),
      listDeliveryPartners().catch(() => ({ partners: [] })),
    ])
      .then(([ordData, partData]) => {
        setOrders(ordData.orders || []);
        setPartners(partData.partners || []);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    const timer = setTimeout(load, 180);
    return () => clearTimeout(timer);
  }, [statusFilter, search, fromDate, toDate]);

  async function applyStatusChange(orderId, nextStatus, note = '') {
    setBusyId(orderId);
    try {
      const data = await updateOrderStatus(orderId, nextStatus, note);
      setOrders((prev) => prev.map((o) => (o._id === orderId ? data.order : o)));
      if (selectedOrder?._id === orderId) setSelectedOrder(data.order);
      setStatusNote('');
      notify(`Order updated to ${nextStatus}.`);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusyId(null);
      setPendingCancel(null);
    }
  }

  function requestStatusChange(order, nextStatus) {
    if (nextStatus === 'Cancelled') {
      setPendingCancel({ order, nextStatus });
      return;
    }
    applyStatusChange(order._id, nextStatus, statusNote);
  }

  async function assignPartner(orderId, deliveryPartnerId) {
    setBusyId(orderId);
    try {
      const data = await assignDeliveryPartner(orderId, deliveryPartnerId);
      setOrders((prev) => prev.map((o) => (o._id === orderId ? data.order : o)));
      if (selectedOrder?._id === orderId) setSelectedOrder(data.order);
      notify(deliveryPartnerId ? 'Delivery partner assigned.' : 'Delivery partner unassigned.');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="kicker">Fulfillment</p>
        <h1 className="font-serif text-4xl">Order management</h1>
      </div>

      <div className="panel grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <input
          className="field"
          placeholder="Search order #, customer, phone…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="field" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          {STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <input
          type="date"
          className="field"
          aria-label="From date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
        />
        <input
          type="date"
          className="field"
          aria-label="To date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
        />
      </div>

      {loading && <LoadingState label="Loading orders…" />}
      {error && <ErrorState message={error} onRetry={load} />}
      {!loading && !error && orders.length === 0 && (
        <EmptyState title="No orders match" text="Try another date range, status filter, or search query." />
      )}

      {!loading && !error && orders.length > 0 && (
        <div className="space-y-4">
          {orders.map((order) => (
            <article key={order._id} className="panel p-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-3">
                <div>
                  <p className="font-medium">
                    {order.orderNumber} · <span className="text-forest">{order.status}</span>
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {order.customerName} ({order.phone}) · {new Date(order.createdAt).toLocaleString()}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {order.deliveryAddress?.street}, {order.deliveryAddress?.city} {order.deliveryAddress?.pincode} ·{' '}
                    {order.paymentMethod} (<strong>{order.paymentStatus}</strong>)
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-serif text-2xl">{formatINR(order.totalAmount)}</span>
                  <select
                    className="field w-auto py-1.5 text-xs"
                    disabled={busyId === order._id}
                    value={order.status}
                    onChange={(e) => requestStatusChange(order, e.target.value)}
                  >
                    {EDIT_STATUSES.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                  <select
                    className="field w-auto py-1.5 text-xs"
                    disabled={busyId === order._id || order.status === 'Cancelled' || order.status === 'Delivered'}
                    value={order.assignedDeliveryPartner || ''}
                    onChange={(e) => assignPartner(order._id, e.target.value)}
                  >
                    <option value="">Assign partner…</option>
                    {partners.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="btn-line px-2.5 py-1.5 text-xs"
                    onClick={() => setSelectedOrder(order)}
                  >
                    <Eye size={13} /> Details
                  </button>
                </div>
              </div>
              <ul className="mt-3 grid gap-1 text-xs text-muted sm:grid-cols-2">
                {order.items.map((item) => (
                  <li key={`${item.product}-${item.name}`}>
                    {item.name} × {item.quantity} — {formatINR(item.lineTotal)}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      )}

      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
          <div className="panel max-h-[90vh] w-full max-w-2xl overflow-y-auto bg-card p-6 shadow-soft">
            <div className="flex items-start justify-between border-b border-line pb-3">
              <div>
                <p className="kicker">{selectedOrder.orderNumber}</p>
                <h2 className="font-serif text-2xl">{selectedOrder.status}</h2>
              </div>
              <button type="button" onClick={() => setSelectedOrder(null)} aria-label="Close">
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 grid gap-4 text-xs sm:grid-cols-2">
              <div className="border border-line bg-paper p-3">
                <p className="font-medium text-ink">Customer &amp; delivery</p>
                <p className="mt-1">{selectedOrder.customerName} · {selectedOrder.phone}</p>
                <p className="mt-1 text-muted">
                  {selectedOrder.deliveryAddress?.street}
                  {selectedOrder.deliveryAddress?.landmark ? `, ${selectedOrder.deliveryAddress.landmark}` : ''},{' '}
                  {selectedOrder.deliveryAddress?.city}, {selectedOrder.deliveryAddress?.state}{' '}
                  {selectedOrder.deliveryAddress?.pincode}
                </p>
                {selectedOrder.deliveryInstructions && (
                  <p className="mt-1 text-muted">Note: {selectedOrder.deliveryInstructions}</p>
                )}
              </div>
              <div className="border border-line bg-paper p-3">
                <p className="font-medium text-ink">Payment &amp; dispatch</p>
                <p className="mt-1">{selectedOrder.paymentMethod} · <strong>{selectedOrder.paymentStatus}</strong></p>
                {selectedOrder.paymentDetails?.transactionId && (
                  <p className="mt-1 text-muted">Ref: {selectedOrder.paymentDetails.transactionId}</p>
                )}
                <p className="mt-1 text-muted">
                  Partner: {selectedOrder.deliveryPartnerName || 'Unassigned'}
                </p>
              </div>
            </div>

            <div className="mt-4">
              <p className="text-xs font-medium uppercase tracking-wide text-muted">Items</p>
              <ul className="mt-2 divide-y divide-line border-t border-line text-sm">
                {selectedOrder.items.map((item) => (
                  <li key={`${item.product}-${item.name}`} className="flex justify-between py-2">
                    <span>{item.name} ({item.unit}) × {item.quantity}</span>
                    <span>{formatINR(item.lineTotal)}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-2 space-y-1 border-t border-line pt-2 text-xs text-muted">
                <div className="flex justify-between"><span>Subtotal</span><span>{formatINR(selectedOrder.subtotal)}</span></div>
                {selectedOrder.couponDiscount > 0 && (
                  <div className="flex justify-between text-sage"><span>Coupon ({selectedOrder.couponCode})</span><span>−{formatINR(selectedOrder.couponDiscount)}</span></div>
                )}
                <div className="flex justify-between"><span>Delivery fee</span><span>{formatINR(selectedOrder.deliveryFee)}</span></div>
                <div className="flex justify-between text-sm font-medium text-ink"><span>Total</span><span>{formatINR(selectedOrder.totalAmount)}</span></div>
              </div>
            </div>

            <div className="mt-4 border-t border-line pt-4">
              <p className="text-xs font-medium uppercase tracking-wide text-muted">Update status with note</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <input
                  className="field flex-1 text-xs"
                  placeholder="Optional timeline note…"
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                />
                <select
                  className="field w-auto text-xs"
                  value={selectedOrder.status}
                  onChange={(e) => requestStatusChange(selectedOrder, e.target.value)}
                >
                  {EDIT_STATUSES.map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
            </div>

            {selectedOrder.statusHistory?.length > 0 && (
              <div className="mt-4 border-t border-line pt-4">
                <p className="text-xs font-medium uppercase tracking-wide text-muted">Order history</p>
                <ul className="mt-2 space-y-2 text-xs">
                  {selectedOrder.statusHistory.map((h, i) => (
                    <li key={`${h.status}-${i}`} className="border-l-2 border-sage pl-3">
                      <p className="font-medium text-ink">{h.status}</p>
                      <p className="text-muted">{new Date(h.timestamp).toLocaleString()}{h.note ? ` · ${h.note}` : ''}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingCancel)}
        title={`Cancel ${pendingCancel?.order?.orderNumber}?`}
        message="Cancelling replenishes product inventory and marks any paid online order as Refunded."
        confirmLabel="Confirm cancellation"
        busy={Boolean(busyId)}
        onConfirm={() => applyStatusChange(pendingCancel.order._id, 'Cancelled', statusNote || 'Cancelled by administrator')}
        onCancel={() => setPendingCancel(null)}
      />
    </div>
  );
}
