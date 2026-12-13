import { useEffect, useState } from 'react';
import { getAdminSettings, updateAdminSettings } from '../../api/adminApi.js';
import { ErrorState } from '../../components/ErrorState.jsx';
import { LoadingState } from '../../components/LoadingState.jsx';
import { useNotify } from '../../context/NotificationContext.jsx';

export default function AdminSettings() {
  const notify = useNotify();
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function load() {
    setLoading(true);
    setError('');
    getAdminSettings()
      .then((d) => setForm(d.settings))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
  }, []);

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const data = await updateAdminSettings(form);
      setForm(data.settings);
      notify('Website settings saved to MongoDB.');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <LoadingState label="Loading store settings…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <p className="kicker">Configuration</p>
        <h1 className="font-serif text-4xl">Website settings</h1>
        <p className="mt-1 text-sm text-muted">
          Persisted in MongoDB (`StoreSetting`) and applied to checkout delivery fee calculations.
        </p>
      </div>

      <form onSubmit={save} className="panel space-y-4 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm">
            Store name
            <input
              className="field mt-1"
              required
              value={form.storeName || ''}
              onChange={(e) => setForm({ ...form, storeName: e.target.value })}
            />
          </label>
          <label className="text-sm">
            Tagline
            <input
              className="field mt-1"
              value={form.tagline || ''}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
            />
          </label>
          <label className="text-sm">
            Support email
            <input
              className="field mt-1"
              type="email"
              value={form.supportEmail || ''}
              onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
            />
          </label>
          <label className="text-sm">
            Support phone
            <input
              className="field mt-1"
              value={form.supportPhone || ''}
              onChange={(e) => setForm({ ...form, supportPhone: e.target.value })}
            />
          </label>
          <label className="text-sm">
            Free delivery threshold (₹)
            <input
              className="field mt-1"
              type="number"
              min="0"
              value={form.freeDeliveryThreshold ?? 500}
              onChange={(e) => setForm({ ...form, freeDeliveryThreshold: Number(e.target.value) })}
            />
          </label>
          <label className="text-sm">
            Flat delivery fee under threshold (₹)
            <input
              className="field mt-1"
              type="number"
              min="0"
              value={form.flatDeliveryFee ?? 15}
              onChange={(e) => setForm({ ...form, flatDeliveryFee: Number(e.target.value) })}
            />
          </label>
        </div>
        <label className="block text-sm">
          Store announcement banner text
          <input
            className="field mt-1"
            value={form.announcementText || ''}
            onChange={(e) => setForm({ ...form, announcementText: e.target.value })}
          />
        </label>
        <button className="btn-primary" disabled={saving}>
          {saving ? 'Saving…' : 'Save settings'}
        </button>
      </form>
    </div>
  );
}
