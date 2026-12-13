import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, X } from 'lucide-react';
import { listProducts } from '../api/productsApi.js';
import { EmptyState } from '../components/EmptyState.jsx';
import { ErrorState } from '../components/ErrorState.jsx';
import { LoadingState } from '../components/LoadingState.jsx';
import { ProductGrid } from '../components/ProductGrid.jsx';

const SORTS = [
  ['popular', 'Most ordered'],
  ['price_asc', 'Price, low to high'],
  ['price_desc', 'Price, high to low'],
  ['best_value', 'Best unit price'],
  ['rating_desc', 'Highest rated'],
  ['discount_desc', 'Largest discount'],
  ['newest', 'Newest'],
];

export function ShopFilters({ facets, values, onChange, onReset, lockCategory = false }) {
  const brands = facets?.brands || [];
  const categories = facets?.categories || [];
  const hasActiveFilters = Boolean(
    (!lockCategory && values.category) ||
      values.brand ||
      values.minPrice ||
      values.maxPrice ||
      values.minRating ||
      values.inStock === 'true' ||
      values.hasDiscount === 'true' ||
      values.essentials === 'true'
  );

  return (
    <aside className="panel h-fit space-y-4 p-4">
      <div className="flex items-center justify-between border-b border-line pb-3">
        <span className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.14em] text-sage">
          <SlidersHorizontal size={13} /> Filters
        </span>
        {hasActiveFilters && onReset && (
          <button type="button" onClick={onReset} className="inline-flex items-center gap-1 text-xs text-terracotta hover:underline">
            <X size={12} /> Clear
          </button>
        )}
      </div>
      {!lockCategory && (
        <label className="block text-sm">
          <span className="text-muted">Category</span>
          <select className="field mt-1" value={values.category} onChange={(e) => onChange({ category: e.target.value, page: 1 })}>
            <option value="">All aisles</option>
            {categories.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
      )}
      <label className="block text-sm">
        <span className="text-muted">Brand</span>
        <select className="field mt-1" value={values.brand} onChange={(e) => onChange({ brand: e.target.value, page: 1 })}>
          <option value="">All brands</option>
          {brands.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-sm">
          <span className="text-muted">Min ₹</span>
          <input className="field mt-1" inputMode="numeric" placeholder="0" value={values.minPrice} onChange={(e) => onChange({ minPrice: e.target.value, page: 1 })} />
        </label>
        <label className="text-sm">
          <span className="text-muted">Max ₹</span>
          <input className="field mt-1" inputMode="numeric" placeholder="500" value={values.maxPrice} onChange={(e) => onChange({ maxPrice: e.target.value, page: 1 })} />
        </label>
      </div>
      <label className="block text-sm">
        <span className="text-muted">Minimum rating</span>
        <select className="field mt-1" value={values.minRating} onChange={(e) => onChange({ minRating: e.target.value, page: 1 })}>
          <option value="">Any rating</option>
          <option value="4.5">4.5 stars & up</option>
          <option value="4">4.0 stars & up</option>
          <option value="3.5">3.5 stars & up</option>
        </select>
      </label>
      <div className="space-y-2 border-t border-line pt-3 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={values.inStock === 'true'} onChange={(e) => onChange({ inStock: e.target.checked ? 'true' : '', page: 1 })} />
          In stock only
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={values.hasDiscount === 'true'} onChange={(e) => onChange({ hasDiscount: e.target.checked ? 'true' : '', page: 1 })} />
          On offer
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={values.essentials === 'true'} onChange={(e) => onChange({ essentials: e.target.checked ? 'true' : '', page: 1 })} />
          Everyday essentials
        </label>
      </div>
    </aside>
  );
}

export function useCatalog(fixed = {}) {
  const [params, setParams] = useSearchParams();
  const values = {
    search: params.get('search') || '',
    category: fixed.category || params.get('category') || '',
    brand: params.get('brand') || '',
    minPrice: params.get('minPrice') || '',
    maxPrice: params.get('maxPrice') || '',
    minRating: params.get('minRating') || '',
    inStock: params.get('inStock') || '',
    hasDiscount: params.get('hasDiscount') || '',
    essentials: params.get('essentials') || '',
    sort: params.get('sort') || 'popular',
    page: Number(params.get('page')) || 1,
  };
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const queryKey = JSON.stringify({ ...values, ...fixed });

  function load() {
    setLoading(true);
    setError('');
    listProducts({ ...values, ...fixed, limit: 24 })
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
  }, [queryKey]);

  function update(next) {
    const merged = { ...values, ...next };
    const cleaned = {};
    Object.entries(merged).forEach(([key, value]) => {
      if (fixed.category && key === 'category') return;
      if (key === 'page' && Number(value) <= 1) return;
      if (value) cleaned[key] = String(value);
    });
    if (cleaned.sort === 'popular') delete cleaned.sort;
    setParams(cleaned);
  }

  function reset() {
    setParams(values.search ? { search: values.search } : {});
  }

  return { values, data, loading, error, update, reset, reload: load };
}

export default function Shop() {
  const { values, data, loading, error, update, reset, reload } = useCatalog();
  const products = data?.products || [];
  const pagination = data?.pagination || { total: 0, page: 1, totalPages: 1 };
  const categories = data?.facets?.categories || [];

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="kicker">The market</p>
          <h1 className="font-serif text-4xl">Shop</h1>
        </div>
        <label className="text-sm">
          <span className="sr-only">Sort</span>
          <select className="field" value={values.sort} onChange={(e) => update({ sort: e.target.value, page: 1 })}>
            {SORTS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </header>

      <div className="mb-4">
        <input
          className="field"
          placeholder="Search apples, milk, rice, brand…"
          value={values.search}
          onChange={(e) => update({ search: e.target.value, page: 1 })}
        />
      </div>

      {categories.length > 0 && (
        <div className="mb-6 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => update({ category: '', page: 1 })}
            className={!values.category ? 'btn-primary shrink-0 px-3 py-1.5 text-xs' : 'btn-line shrink-0 px-3 py-1.5 text-xs'}
          >
            All aisles
          </button>
          {categories.map((cat) => (
            <button
              type="button"
              key={cat}
              onClick={() => update({ category: values.category === cat ? '' : cat, page: 1 })}
              className={values.category === cat ? 'btn-primary shrink-0 px-3 py-1.5 text-xs' : 'btn-line shrink-0 px-3 py-1.5 text-xs'}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-8 md:grid-cols-[240px_1fr]">
        <ShopFilters facets={data?.facets} values={values} onChange={update} onReset={reset} />
        <div>
          {loading && <LoadingState cards={8} />}
          {error && <ErrorState message={error} onRetry={reload} />}
          {!loading && !error && products.length === 0 && (
            <EmptyState
              title="No matching groceries"
              text="Try another aisle, clear a price filter, or broaden your search."
            />
          )}
          {!loading && !error && products.length > 0 && (
            <>
              <div className="mb-4 flex items-center justify-between text-sm text-muted">
                <span>
                  {pagination.total} {pagination.total === 1 ? 'product' : 'products'}
                </span>
                {pagination.totalPages > 1 && (
                  <span>
                    Page {pagination.page} of {pagination.totalPages}
                  </span>
                )}
              </div>
              <ProductGrid products={products} />
              {pagination.totalPages > 1 && (
                <div className="mt-8 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    className="btn-line px-3 py-2 text-xs"
                    disabled={pagination.page <= 1}
                    onClick={() => update({ page: pagination.page - 1 })}
                  >
                    Previous
                  </button>
                  <span className="text-sm text-muted">
                    {pagination.page} / {pagination.totalPages}
                  </span>
                  <button
                    type="button"
                    className="btn-line px-3 py-2 text-xs"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => update({ page: pagination.page + 1 })}
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
