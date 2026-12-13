import { useEffect, useState } from 'react';
import { Eye, EyeOff, Package, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  createAdminCategory,
  deleteAdminCategory,
  listAdminCategories,
  updateAdminCategory,
} from '../../api/adminApi.js';
import { listProducts } from '../../api/productsApi.js';
import { ConfirmDialog } from '../../components/admin/ConfirmDialog.jsx';
import { ImageUploader } from '../../components/admin/ImageUploader.jsx';
import { ErrorState } from '../../components/ErrorState.jsx';
import { LoadingState } from '../../components/LoadingState.jsx';
import { useNotify } from '../../context/NotificationContext.jsx';
import { formatINR } from '../../utils/currency.js';

const BLANK = { name: '', description: '', image: '', sortOrder: 0, isActive: true };

export default function AdminCategories() {
  const notify = useNotify();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(BLANK);
  const [saving, setSaving] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [inspectCategory, setInspectCategory] = useState(null);
  const [categoryProducts, setCategoryProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(false);

  function load() {
    setLoading(true);
    setError('');
    listAdminCategories()
      .then((data) => setCategories(data.categories || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
  }, []);

  function startEdit(cat) {
    setEditingId(cat._id);
    setForm({
      name: cat.name || '',
      description: cat.description || '',
      image: cat.image || '',
      sortOrder: cat.sortOrder ?? 0,
      isActive: cat.isActive !== false,
    });
    setShowForm(true);
  }

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        await updateAdminCategory(editingId, form);
        notify('Category updated.');
      } else {
        await createAdminCategory(form);
        notify('Category created.');
      }
      setShowForm(false);
      setEditingId(null);
      setForm(BLANK);
      load();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function toggleVisibility(cat) {
    try {
      await updateAdminCategory(cat._id, { isActive: !cat.isActive });
      notify(`${cat.name} ${cat.isActive ? 'hidden' : 'visible'}.`);
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function confirmDelete() {
    if (!confirmTarget) return;
    setSaving(true);
    try {
      await deleteAdminCategory(confirmTarget._id);
      notify(`Deleted category "${confirmTarget.name}".`);
      setConfirmTarget(null);
      load();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function viewProducts(cat) {
    setInspectCategory(cat);
    setLoadingProducts(true);
    try {
      const data = await listProducts({ category: cat.name, includeInactive: 'true', limit: 50 });
      setCategoryProducts(data.products || []);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoadingProducts(false);
    }
  }

  if (loading) return <LoadingState label="Loading categories…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="kicker">Aisles</p>
          <h1 className="font-serif text-4xl">Category management</h1>
        </div>
        <button
          type="button"
          className="btn-primary text-xs"
          onClick={() => {
            setEditingId(null);
            setForm(BLANK);
            setShowForm(true);
          }}
        >
          <Plus size={14} /> Add category
        </button>
      </header>

      {showForm && (
        <form onSubmit={save} className="panel space-y-4 p-5">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <h2 className="font-serif text-2xl">{editingId ? 'Edit category' : 'New category'}</h2>
            <button type="button" onClick={() => setShowForm(false)} aria-label="Close form">
              <X size={18} />
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">
              Category name
              <input className="field mt-1" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </label>
            <label className="text-sm">
              Sort order
              <input className="field mt-1" type="number" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })} />
            </label>
            <div className="sm:col-span-2">
              <ImageUploader
                label="Category image URL or upload"
                value={form.image}
                onChange={(url) => setForm({ ...form, image: url })}
              />
            </div>
            <label className="text-sm sm:col-span-2">
              Description
              <textarea className="field mt-1" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </label>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
            Visible in storefront
          </label>
          <div className="flex gap-3">
            <button className="btn-primary" disabled={saving}>
              {saving ? 'Saving…' : editingId ? 'Save changes' : 'Create category'}
            </button>
            <button type="button" className="btn-line" onClick={() => setShowForm(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((cat) => (
          <article key={cat._id} className="panel flex flex-col justify-between overflow-hidden text-sm">
            {cat.image && (
              <div className="aspect-[16/9] bg-paper">
                <img src={cat.image} alt={cat.name} className="h-full w-full object-cover" />
              </div>
            )}
            <div className="flex flex-1 flex-col justify-between p-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-medium text-ink">{cat.name}</p>
                    <p className="text-xs text-muted">
                      {cat.productCount || 0} products · {cat.isActive ? 'Visible' : 'Hidden'}
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      className="btn-line px-2 py-1 text-xs"
                      onClick={() => toggleVisibility(cat)}
                      title={cat.isActive ? 'Hide category' : 'Show category'}
                    >
                      {cat.isActive ? <Eye size={12} /> : <EyeOff size={12} />}
                    </button>
                    <button type="button" className="btn-line px-2 py-1 text-xs" onClick={() => startEdit(cat)}>
                      <Pencil size={12} />
                    </button>
                    <button
                      type="button"
                      className="btn-quiet text-xs text-terracotta"
                      onClick={() => setConfirmTarget(cat)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
                {cat.description && <p className="mt-2 text-xs text-muted">{cat.description}</p>}
              </div>
              <button
                type="button"
                onClick={() => viewProducts(cat)}
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-forest hover:underline"
              >
                <Package size={13} /> View products in {cat.name}
              </button>
            </div>
          </article>
        ))}
      </div>

      {inspectCategory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
          <div className="panel max-h-[85vh] w-full max-w-xl overflow-y-auto bg-card p-6 shadow-soft">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div>
                <p className="kicker">Aisle products</p>
                <h2 className="font-serif text-2xl">{inspectCategory.name}</h2>
              </div>
              <button type="button" onClick={() => setInspectCategory(null)} aria-label="Close">
                <X size={18} />
              </button>
            </div>
            {loadingProducts ? (
              <LoadingState label="Loading products…" />
            ) : categoryProducts.length === 0 ? (
              <p className="py-6 text-sm text-muted">No products assigned to this category yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-line text-sm">
                {categoryProducts.map((p) => (
                  <li key={p._id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="flex items-center gap-3">
                      <img src={p.image} alt="" className="h-9 w-9 bg-paper object-cover" />
                      <div>
                        <p className="font-medium">{p.name}</p>
                        <p className="text-xs text-muted">{p.unit} · Stock: {p.stock}</p>
                      </div>
                    </div>
                    <span className="font-medium">{formatINR(p.price)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title={`Delete category "${confirmTarget?.name}"?`}
        message="Products referencing this category keep their label, while the aisle entry is removed."
        confirmLabel="Delete category"
        busy={saving}
        onConfirm={confirmDelete}
        onCancel={() => setConfirmTarget(null)}
      />
    </div>
  );
}
