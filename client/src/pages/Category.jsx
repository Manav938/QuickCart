import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getCategories } from '../api/productsApi.js';
import { EmptyState } from '../components/EmptyState.jsx';
import { ErrorState } from '../components/ErrorState.jsx';
import { LoadingState } from '../components/LoadingState.jsx';
import { ProductGrid } from '../components/ProductGrid.jsx';
import { categoryFromSlug } from '../utils/slug.js';
import { ShopFilters, useCatalog } from './Shop.jsx';

export default function Category() {
  const { slug } = useParams();
  const [categories, setCategories] = useState([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setReady(false);
    getCategories()
      .then((data) => setCategories(data.categories || []))
      .catch((err) => setError(err.message))
      .finally(() => setReady(true));
  }, [slug]);

  const match = categoryFromSlug(categories, slug);
  if (!ready) return <LoadingState label="Opening the aisle…" />;
  if (error) return <ErrorState message={error} />;
  if (!match) {
    return (
      <div className="panel px-6 py-12 text-center">
        <p className="kicker">Aisle</p>
        <h1 className="mt-2 font-serif text-3xl">That aisle is not on the floor.</h1>
        <Link to="/shop" className="btn-primary mt-5">
          Browse the shop
        </Link>
      </div>
    );
  }
  return <CategoryCatalog category={match} />;
}

function CategoryCatalog({ category }) {
  const { values, data, loading, error, update, reset, reload } = useCatalog({ category: category.name });
  const products = data?.products || [];
  return (
    <div>
      <p className="text-sm text-muted">
        <Link to="/shop" className="hover:underline">Shop</Link> / {category.name}
      </p>
      <p className="kicker mt-3">Aisle</p>
      <h1 className="font-serif text-4xl">{category.name}</h1>
      <p className="mt-2 text-sm text-muted">
        {category.description || `${data?.pagination?.total ?? '…'} products in this aisle.`}
      </p>
      <div className="mt-6 grid gap-8 md:grid-cols-[240px_1fr]">
        <ShopFilters
          facets={data?.facets}
          values={{ ...values, category: category.name }}
          onChange={update}
          onReset={reset}
          lockCategory
        />
        <div>
          {loading && <LoadingState cards={8} />}
          {error && <ErrorState message={error} onRetry={reload} />}
          {!loading && !error && products.length === 0 && (
            <EmptyState title="No matches in this aisle" text="Clear a filter or browse the full market." action="Reset filters" to={`/category/${category.slug || ''}`} />
          )}
          {!loading && !error && products.length > 0 && <ProductGrid products={products} />}
        </div>
      </div>
    </div>
  );
}
