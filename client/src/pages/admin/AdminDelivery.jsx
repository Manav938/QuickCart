import { useEffect, useState } from 'react';
import { MapPin, Plus, Trash2, Truck } from 'lucide-react';
import {
  addServiceArea,
  assignDeliveryPartner,
  createDeliveryPartner,
  listDeliveryPartners,
  listOrders,
  removeServiceArea,
} from '../../api/adminApi.js';
import { listServiceAreas } from '../../api/deliveryApi.js';
import { ErrorState } from '../../components/ErrorState.jsx';
import { LoadingState } from '../../components/LoadingState.jsx';
import { useNotify } from '../../context/NotificationContext.jsx';
import { formatINR } from '../../utils/currency.js';

export default function AdminDelivery() {
  const notify = useNotify();
  const [partners, setPartners] = useState([]);
  const [orders, setOrders] = useState([]);
  const [areas, setAreas] = useState([]);
  const [partnerForm, setPartnerForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [areaForm, setAreaForm] = useState({ pincode: '', areaName: '', city: '', estimatedWindow: '30–45 mins' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function load() {
    setLoading(true);
    setError('');
    Promise.all([listDeliveryPartners(), listOrders({ limit: 50 }), listServiceAreas()])
      .then(([p, o, a]) => {
        setPartners(p.partners || []);
        setOrders(o.orders || []);
        setAreas(a.areas || []);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
  }, []);

  async function addPartner(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await createDeliveryPartner(partnerForm);
      setPartnerForm({ name: '', email: '', phone: '', password: '' });
      notify('Delivery partner added.');
      load();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function createArea(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await addServiceArea(areaForm);
      setAreaForm({ pincode: '', areaName: '', city: '', estimatedWindow: '30–45 mins' });
      notify('Serviceable pincode added.');
      load();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function deleteArea(id) {
    try {
      await removeServiceArea(id);
      notify('Service area removed.');
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function assign(orderId, partnerId) {
    try {
      await assignDeliveryPartner(orderId, partnerId);
      notify(partnerId ? 'Partner assigned.' : 'Partner unassigned.');
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  if (loading) return <LoadingState label="Loading delivery operations…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const pendingDeliveries = orders.filter((o) =>
    ['Order Placed', 'Confirmed', 'Preparing', 'Ready for Pickup', 'Out for Delivery'].includes(o.status)
  );
  const completedDeliveries = orders.filter((o) => o.status === 'Delivered');

  return (
    <div className="space-y-8">
      <div>
        <p className="kicker">Logistics</p>
        <h1 className="font-serif text-4xl">Delivery management</h1>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="panel p-4">
          <p className="text-xs uppercase tracking-wide text-sage">Delivery partners</p>
          <p className="mt-2 font-serif text-3xl">{partners.length}</p>
        </div>
        <div className="panel p-4">
          <p className="text-xs uppercase tracking-wide text-sage">Pending deliveries</p>
          <p className="mt-2 font-serif text-3xl">{pendingDeliveries.length}</p>
        </div>
        <div className="panel p-4">
          <p className="text-xs uppercase tracking-wide text-sage">Completed deliveries</p>
          <p className="mt-2 font-serif text-3xl">{completedDeliveries.length}</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="panel space-y-4 p-5">
          <h2 className="flex items-center gap-2 font-serif text-2xl">
            <Truck size={18} /> Delivery partners
          </h2>
          <div className="divide-y divide-line text-sm">
            {partners.map((p) => (
              <div key={p._id} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="font-medium">{p.name}</p>
                  <p className="text-xs text-muted">{p.email} · {p.phone || 'No phone'}</p>
                </div>
                <div className="text-right text-xs">
                  <span className="text-terracotta">{p.activeCount} active</span> ·{' '}
                  <span className="text-forest">{p.completedCount} done</span>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={addPartner} className="space-y-3 border-t border-line pt-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted">Add delivery partner</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <input className="field" required placeholder="Full name" value={partnerForm.name} onChange={(e) => setPartnerForm({ ...partnerForm, name: e.target.value })} />
              <input className="field" required type="email" placeholder="Email" value={partnerForm.email} onChange={(e) => setPartnerForm({ ...partnerForm, email: e.target.value })} />
              <input className="field" placeholder="Phone" value={partnerForm.phone} onChange={(e) => setPartnerForm({ ...partnerForm, phone: e.target.value })} />
              <input className="field" required type="password" minLength={6} placeholder="Password (6+ chars)" value={partnerForm.password} onChange={(e) => setPartnerForm({ ...partnerForm, password: e.target.value })} />
            </div>
            <button className="btn-primary text-xs" disabled={saving}>
              <Plus size={13} /> Register partner
            </button>
          </form>
        </section>

        <section className="panel space-y-4 p-5">
          <h2 className="flex items-center gap-2 font-serif text-2xl">
            <MapPin size={18} /> Serviceable areas ({areas.length})
          </h2>
          <div className="max-h-56 divide-y divide-line overflow-y-auto text-sm">
            {areas.map((a) => (
              <div key={a._id} className="flex items-center justify-between py-2">
                <div>
                  <p className="font-medium">{a.pincode} · {a.areaName}</p>
                  <p className="text-xs text-muted">{a.city} · {a.estimatedWindow}</p>
                </div>
                <button type="button" className="btn-quiet text-terracotta" onClick={() => deleteArea(a._id)}>
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
          <form onSubmit={createArea} className="space-y-3 border-t border-line pt-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted">Add serviceable pincode</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <input className="field" required placeholder="Pincode" value={areaForm.pincode} onChange={(e) => setAreaForm({ ...areaForm, pincode: e.target.value })} />
              <input className="field" required placeholder="Area name" value={areaForm.areaName} onChange={(e) => setAreaForm({ ...areaForm, areaName: e.target.value })} />
              <input className="field" required placeholder="City" value={areaForm.city} onChange={(e) => setAreaForm({ ...areaForm, city: e.target.value })} />
              <input className="field" placeholder="Est. window" value={areaForm.estimatedWindow} onChange={(e) => setAreaForm({ ...areaForm, estimatedWindow: e.target.value })} />
            </div>
            <button className="btn-line text-xs" disabled={saving}>
              <Plus size={13} /> Add pincode
            </button>
          </form>
        </section>
      </div>

      <section className="panel p-5">
        <h2 className="font-serif text-2xl">Active dispatch queue</h2>
        {pendingDeliveries.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No pending deliveries in the queue.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="py-2 pr-4">Order</th>
                  <th className="py-2 pr-4">Destination</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Amount</th>
                  <th className="py-2 text-right">Assigned partner</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {pendingDeliveries.map((o) => (
                  <tr key={o._id}>
                    <td className="py-2.5 pr-4 font-medium">{o.orderNumber}</td>
                    <td className="py-2.5 pr-4 text-xs text-muted">
                      {o.customerName} · {o.deliveryAddress?.city} {o.deliveryAddress?.pincode}
                    </td>
                    <td className="py-2.5 pr-4 text-xs">{o.status}</td>
                    <td className="py-2.5 pr-4 font-medium">{formatINR(o.totalAmount)}</td>
                    <td className="py-2.5 text-right">
                      <select
                        className="field w-auto py-1 text-xs"
                        value={o.assignedDeliveryPartner || ''}
                        onChange={(e) => assign(o._id, e.target.value)}
                      >
                        <option value="">Unassigned</option>
                        {partners.map((p) => (
                          <option key={p._id} value={p._id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
