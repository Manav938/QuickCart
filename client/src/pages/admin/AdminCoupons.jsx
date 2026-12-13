import { useEffect, useState } from 'react';
import { Pencil, Trash2, X } from 'lucide-react';
import { createCoupon, deleteCoupon, listCoupons, updateCoupon } from '../../api/adminApi.js';
import { ConfirmDialog } from '../../components/admin/ConfirmDialog.jsx';
import { ErrorState } from '../../components/ErrorState.jsx';
import { LoadingState } from '../../components/LoadingState.jsx';
import { useNotify } from '../../context/NotificationContext.jsx';
import { formatINR } from '../../utils/currency.js';

const BLANK = {
  code: '',
  description: '',
  discountType: 'flat',
  discountValue: '',
  minPurchase: 0,
  maxDiscount: '',
  usageLimit: '',
  expiresAt: '',
  isActive: true,
};

export default function AdminCoupons() {
  const notify = useNotify();
  const [coupons, setCoupons] = useState([]);
  const [form, setForm] = useState(BLANK);
  const [editingId, setEditingId] = useState(null);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function load() {
    setLoading(true);
    setError('');
    listCoupons()
      .then((data) => setCoupons(data.coupons || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
  }, []);

  function startEdit(c) {
    setEditingId(c._id);
    setForm({
      code: c.code || '',
      description: c.description || '',
      discountType: c.discountType || 'flat',
      discountValue: c.discountValue ?? '',
      minPurchase: c.minPurchase ?? 0,
      maxDiscount: c.maxDiscount ?? '',
      usageLimit: c.usageLimit ?? '',
      expiresAt: c.expiresAt ? new Date(c.expiresAt).toISOString().slice(0, 10) : '',
      isActive: c.isActive !== false,
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(BLANK);
  }

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        code: form.code.trim().toUpperCase(),
        discountValue: Number(form.discountValue),
        minPurchase: Number(form.minPurchase) || 0,
        maxDiscount: form.maxDiscount ? Number(form.maxDiscount) : null,
        usageLimit: form.usageLimit ? Number(form.usageLimit) : null,
        expiresAt: form.expiresAt || null,
      };
      if (editingId) {
        await updateCoupon(editingId, payload);
        notify('Coupon updated.');
      } else {
        await createCoupon(payload);
        notify('Coupon created.');
      }
      cancelEdit();
      load();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(coupon) {
    try {
      await updateCoupon(coupon._id, { isActive: !coupon.isActive });
      notify(`Coupon ${coupon.code} ${coupon.isActive ? 'deactivated' : 'activated'}.`);
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function confirmDelete() {
    if (!confirmTarget) return;
    setSaving(true);
    try {
      await deleteCoupon(confirmTarget._id);
      notify(`Coupon ${confirmTarget.code} deleted.`);
      setConfirmTarget(null);
      load();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <LoadingState label="Loading coupons…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <div>
        <p className="kicker">Promotions</p>
        <h1 className="font-serif text-4xl">Coupons &amp; discounts</h1>
      </div>

      <form onSubmit={submit} className="panel space-y-4 p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl">{editingId ? `Edit coupon ${form.code}` : 'Create coupon'}</h2>
          {editingId && (
            <button type="button" onClick={cancelEdit} className="btn-quiet text-xs">
              <X size={14} /> Cancel edit
            </button>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            className="field uppercase"
            required
            placeholder="Code (e.g. FRESH10)"
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
          />
          <select
            className="field"
            value={form.discountType}
            onChange={(e) => setForm({ ...form, discountType: e.target.value })}
          >
            <option value="flat">Flat amount (₹)</option>
            <option value="percentage">Percentage (%)</option>
          </select>
          <input
            className="field"
            required
            type="number"
            min="1"
            placeholder="Discount value"
            value={form.discountValue}
            onChange={(e) => setForm({ ...form, discountValue: e.target.value })}
          />
          <input
            className="field"
            type="number"
            min="0"
            placeholder="Min order subtotal (₹)"
            value={form.minPurchase}
            onChange={(e) => setForm({ ...form, minPurchase: e.target.value })}
          />
          <input
            className="field sm:col-span-2"
            placeholder="Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          <input
            className="field"
            type="number"
            min="0"
            placeholder="Max discount cap (optional)"
            value={form.maxDiscount}
            onChange={(e) => setForm({ ...form, maxDiscount: e.target.value })}
          />
          <input
            className="field"
            type="date"
            aria-label="Expiry date"
            value={form.expiresAt}
            onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
          />
          <input
            className="field"
            type="number"
            min="1"
            placeholder="Usage limit (optional)"
            value={form.usageLimit}
            onChange={(e) => setForm({ ...form, usageLimit: e.target.value })}
          />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
            />
            Active immediately
          </label>
        </div>
        <button className="btn-primary" disabled={saving}>
          {saving ? 'Saving…' : editingId ? 'Save coupon changes' : 'Create coupon'}
        </button>
      </form>

      <div className="panel overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-paper text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Discount</th>
              <th className="px-4 py-3">Min order</th>
              <th className="px-4 py-3">Expiry</th>
              <th className="px-4 py-3">Used</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {coupons.map((c) => (
              <tr key={c._id}>
                <td className="px-4 py-3">
                  <p className="font-medium">{c.code}</p>
                  {c.description && <p className="text-xs text-muted">{c.description}</p>}
                </td>
                <td className="px-4 py-3">
                  {c.discountType === 'percentage' ? `${c.discountValue}%` : formatINR(c.discountValue)}
                  {c.maxDiscount ? ` (cap ${formatINR(c.maxDiscount)})` : ''}
                </td>
                <td className="px-4 py-3">{formatINR(c.minPurchase || 0)}</td>
                <td className="px-4 py-3 text-xs text-muted">
                  {c.expiresAt ? new Date(c.expiresAt).toLocaleDateString() : 'No expiry'}
                </td>
                <td className="px-4 py-3 text-xs text-muted">
                  {c.usedCount || 0}
                  {c.usageLimit ? ` / ${c.usageLimit}` : ''}
                </td>
                <td className="px-4 py-3 text-xs">
                  <button
                    type="button"
                    onClick={() => toggleActive(c)}
                    className={c.isActive ? 'text-forest underline' : 'text-muted underline'}
                  >
                    {c.isActive ? 'Active' : 'Inactive'}
                  </button>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex gap-2">
                    <button type="button" className="btn-line px-2 py-1 text-xs" onClick={() => startEdit(c)}>
                      <Pencil size={12} />
                    </button>
                    <button
                      type="button"
                      className="btn-quiet text-terracotta"
                      onClick={() => setConfirmTarget(c)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title={`Delete coupon ${confirmTarget?.code}?`}
        message="Shoppers will no longer be able to apply this promotional code."
        confirmLabel="Delete coupon"
        busy={saving}
        onConfirm={confirmDelete}
        onCancel={() => setConfirmTarget(null)}
      />
    </div>
  );
}
