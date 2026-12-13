import { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import {
  createProduct,
  deleteProduct,
  listAdminCategories,
  updateProduct,
} from '../../api/adminApi.js';
import { listProducts } from '../../api/productsApi.js';
import { ConfirmDialog } from '../../components/admin/ConfirmDialog.jsx';
import { ImageUploader } from '../../components/admin/ImageUploader.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { ErrorState } from '../../components/ErrorState.jsx';
import { LoadingState } from '../../components/LoadingState.jsx';
import { useNotify } from '../../context/NotificationContext.jsx';
import { formatINR } from '../../utils/currency.js';

const MEASURES = ['g', 'kg', 'ml', 'l', 'pc', 'pack', 'loaf', 'bunch'];

const BLANK_PRODUCT = {
  name: '',
  brand: 'QuickCart Farmstead',
  category: 'Vegetables',
  description: '',
  price: '',
  mrp: '',
  unit: '500 g',
  unitAmount: 500,
  unitMeasure: 'g',
  stock: 20,
  image: '',
  origin: '',
  isEssential: false,
  isFeatured: false,
  isBestSeller: false,
  isActive: true,
};

export default function AdminProducts() {
  const notify = useNotify();
  const [params] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState(['Fruits', 'Vegetables', 'Dairy', 'Bakery', 'Grains', 'Snacks', 'Beverages', 'Household']);
  const [search, setSearch] = useState(params.get('search') || '');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(BLANK_PRODUCT);
  const [saving, setSaving] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState(null);

  useEffect(() => {
    listAdminCategories()
      .then((d) => {
        const names = (d.categories || []).map((c) => c.name);
        if (names.length) setCategories(names);
      })
      .catch(() => {});
  }, []);

  function load() {
    setLoading(true);
    setError('');
    listProducts({
      includeInactive: 'true',
      limit: 12,
      page,
      sort: 'newest',
      search,
      category: categoryFilter,
    })
      .then((data) => {
        setProducts(data.products || []);
        setPagination(data.pagination || { total: 0, totalPages: 1 });
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    const timer = setTimeout(load, 180);
    return () => clearTimeout(timer);
  }, [search, categoryFilter, page]);

  function startCreate() {
    setEditingId(null);
    setForm({ ...BLANK_PRODUCT, category: categories[0] || 'Vegetables' });
    setShowForm(true);
  }

  function startEdit(product) {
    setEditingId(product._id);
    setForm({
      name: product.name || '',
      brand: product.brand || '',
      category: product.category || 'Vegetables',
      description: product.description || '',
      price: product.price ?? '',
      mrp: product.mrp ?? '',
      unit: product.unit || '',
      unitAmount: product.unitAmount ?? 1,
      unitMeasure: product.unitMeasure || 'pc',
      stock: product.stock ?? 0,
      image: product.image || '',
      origin: product.origin || '',
      isEssential: Boolean(product.isEssential),
      isFeatured: Boolean(product.isFeatured),
      isBestSeller: Boolean(product.isBestSeller),
      isActive: product.isActive !== false,
    });
    setShowForm(true);
  }

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        price: Number(form.price),
        mrp: form.mrp ? Number(form.mrp) : Number(form.price),
        unitAmount: Number(form.unitAmount) || 1,
        stock: Number(form.stock) || 0,
      };
      if (editingId) {
        await updateProduct(editingId, payload);
        notify('Product updated.');
      } else {
        await createProduct(payload);
        notify('Product created.');
      }
      setShowForm(false);
      setEditingId(null);
      load();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function toggleAvailability(product) {
    try {
      await updateProduct(product._id, { isActive: !product.isActive });
      notify(`${product.name} ${product.isActive ? 'hidden from store' : 'activated in store'}.`);
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function confirmDelete() {
    if (!confirmTarget) return;
    setSaving(true);
    try {
      await deleteProduct(confirmTarget._id);
      notify(`Deleted "${confirmTarget.name}".`);
      setConfirmTarget(null);
      load();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="kicker">Catalog</p>
          <h1 className="font-serif text-4xl">Product management</h1>
        </div>
        <button type="button" className="btn-primary text-xs" onClick={startCreate}>
          <Plus size={14} /> Add product
        </button>
      </header>

      {showForm && (
        <form onSubmit={save} className="panel space-y-4 p-5">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <h2 className="font-serif text-2xl">{editingId ? 'Edit product' : 'New product'}</h2>
            <button type="button" onClick={() => setShowForm(false)} aria-label="Close form">
              <X size={18} />
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="text-sm">
              Name
              <input className="field mt-1" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </label>
            <label className="text-sm">
              Brand
              <input className="field mt-1" required value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} />
            </label>
            <label className="text-sm">
              Category
              <select className="field mt-1" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {categories.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
            <label className="text-sm">
              Selling price (₹)
              <input className="field mt-1" required type="number" min="0" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
            </label>
            <label className="text-sm">
              MRP (₹)
              <input className="field mt-1" type="number" min="0" step="0.01" value={form.mrp} onChange={(e) => setForm({ ...form, mrp: e.target.value })} />
            </label>
            <label className="text-sm">
              Stock
              <input className="field mt-1" required type="number" min="0" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} />
            </label>
            <label className="text-sm">
              Package label (e.g. 500 g)
              <input className="field mt-1" required value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} />
            </label>
            <label className="text-sm">
              Unit amount
              <input className="field mt-1" required type="number" min="0.01" step="0.01" value={form.unitAmount} onChange={(e) => setForm({ ...form, unitAmount: e.target.value })} />
            </label>
            <label className="text-sm">
              Unit measure
              <select className="field mt-1" value={form.unitMeasure} onChange={(e) => setForm({ ...form, unitMeasure: e.target.value })}>
                {MEASURES.map((m) => <option key={m}>{m}</option>)}
              </select>
            </label>
            <div className="sm:col-span-2">
              <ImageUploader
                label="Product image URL or upload"
                required
                value={form.image}
                onChange={(url) => setForm({ ...form, image: url })}
              />
            </div>
            <label className="text-sm">
              Origin (optional)
              <input className="field mt-1" value={form.origin} onChange={(e) => setForm({ ...form, origin: e.target.value })} />
            </label>
            <label className="text-sm sm:col-span-2 lg:col-span-3">
              Description
              <textarea className="field mt-1" required rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </label>
          </div>
          <div className="flex flex-wrap gap-5 text-sm">
            {[
              ['isActive', 'Active in store'],
              ['isEssential', 'Everyday essential'],
              ['isFeatured', 'Featured pick'],
              ['isBestSeller', 'Best seller'],
            ].map(([field, label]) => (
              <label key={field} className="flex items-center gap-2">
                <input type="checkbox" checked={form[field]} onChange={(e) => setForm({ ...form, [field]: e.target.checked })} />
                {label}
              </label>
            ))}
          </div>
          <div className="flex gap-3">
            <button className="btn-primary" disabled={saving}>
              {saving ? 'Saving…' : editingId ? 'Save changes' : 'Create product'}
            </button>
            <button type="button" className="btn-line" onClick={() => setShowForm(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-3">
        <input
          className="field max-w-sm"
          placeholder="Search products by name, brand, or tag…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <select
          className="field w-auto"
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {loading && <LoadingState label="Loading catalog…" />}
      {error && <ErrorState message={error} onRetry={load} />}
      {!loading && !error && products.length === 0 && (
        <EmptyState title="No products found" text="Try clearing your search or category filter." />
      )}

      {!loading && !error && products.length > 0 && (
        <>
          <div className="panel overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-paper text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Aisle</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Stock</th>
                  <th className="px-4 py-3">Availability</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {products.map((p) => (
                  <tr key={p._id}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <img src={p.image} alt="" className="h-10 w-10 bg-paper object-cover" />
                        <div>
                          <p className="font-medium">{p.name}</p>
                          <p className="text-xs text-muted">{p.brand} · {p.unit}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">{p.category}</td>
                    <td className="px-4 py-3 font-medium">{formatINR(p.price)}</td>
                    <td className={`px-4 py-3 font-medium ${p.stock <= 5 ? 'text-terracotta' : ''}`}>{p.stock}</td>
                    <td className="px-4 py-3 text-xs">
                      <button
                        type="button"
                        onClick={() => toggleAvailability(p)}
                        className={`underline ${p.isActive ? 'text-forest' : 'text-muted'}`}
                      >
                        {p.isActive ? 'Active' : 'Hidden'}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-2">
                        <button type="button" className="btn-line px-2.5 py-1 text-xs" onClick={() => startEdit(p)}>
                          <Pencil size={12} /> Edit
                        </button>
                        <button
                          type="button"
                          className="btn-quiet text-xs text-terracotta"
                          onClick={() => setConfirmTarget(p)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-muted">
              <span>
                Showing page {page} of {pagination.totalPages} ({pagination.total} total)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn-line px-3 py-1.5"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="btn-line px-3 py-1.5"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title={`Delete ${confirmTarget?.name}?`}
        message="This removes the product permanently from MongoDB. Existing order snapshots remain intact."
        confirmLabel="Delete product"
        busy={saving}
        onConfirm={confirmDelete}
        onCancel={() => setConfirmTarget(null)}
      />
    </div>
  );
}
