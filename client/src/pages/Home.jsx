import { useEffect, useState } from 'react';
import { ArrowRight, Package } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getCategories, listProducts } from '../api/productsApi.js';
import { EmptyState } from '../components/EmptyState.jsx';
import { ErrorState } from '../components/ErrorState.jsx';
import { LoadingState } from '../components/LoadingState.jsx';
import { ProductGrid } from '../components/ProductGrid.jsx';
import { formatINR } from '../utils/currency.js';
import { slugify } from '../utils/slug.js';

function Rail({ kicker, title, text, products, to }) {
  if (!products?.length) return null;
  return (
    <section className="mt-14">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="kicker">{kicker}</p>
          <h2 className="mt-1 font-serif text-3xl">{title}</h2>
          {text && <p className="mt-1 max-w-xl text-sm text-muted">{text}</p>}
        </div>
        {to && (
          <Link to={to} className="inline-flex items-center gap-1.5 text-sm text-forest hover:underline">
            View all <ArrowRight size={14} />
          </Link>
        )}
      </div>
      <ProductGrid products={products.slice(0, 4)} />
    </section>
  );
}

export default function Home() {
  const [categories, setCategories] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  function load() {
    setLoading(true);
    setError('');
    Promise.all([getCategories(), listProducts({ limit: 100, sort: 'popular' })])
      .then(([cats, products]) => {
        setCategories(cats.categories || []);
        setCatalog(products.products || []);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
  }, []);

  const picks = catalog.filter((p) => p.isFeatured);
  const value = [...catalog]
    .filter((p) => p.unitPriceValue != null && p.stock > 0)
    .sort((a, b) => a.unitPriceValue - b.unitPriceValue);
  const sellers = catalog.filter((p) => p.isBestSeller);
  const essentials = catalog.filter((p) => p.isEssential);
  const heroProduct = picks[0] || catalog[0];

  return (
    <div>
      <section className="grid items-stretch gap-0 border border-line bg-card md:grid-cols-[1.15fr_0.85fr]">
        <div className="flex flex-col justify-center px-6 py-10 md:px-10 md:py-14">
          <p className="kicker">QuickCart · Indie Market</p>
          <h1 className="mt-3 max-w-xl font-serif text-4xl leading-[1.12] md:text-5xl">
            Groceries that fit your life. And your budget.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-6 text-muted">
            Shop smarter. Spend better. Clear unit pricing, honest neighborhood staples, and a basket planner built around what you actually plan to spend.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/shop" className="btn-primary">
              Explore products
            </Link>
            <Link to="/smart-basket" className="btn-line">
              Build my basket
            </Link>
          </div>
          <div className="mt-8 border-t border-line pt-5">
            <p className="text-xs uppercase tracking-[0.14em] text-muted">Quick Smart Basket budgets</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {[500, 800, 1200].map((amount) => (
                <Link
                  key={amount}
                  to="/smart-basket"
                  state={{ budget: amount }}
                  className="border border-line bg-paper px-3 py-1.5 text-xs text-ink transition hover:border-sage"
                >
                  {formatINR(amount)} weekly fill
                </Link>
              ))}
            </div>
          </div>
        </div>
        <div className="relative min-h-[300px] border-t border-line bg-forest md:border-l md:border-t-0">
          {heroProduct?.image ? (
            <img
              src={heroProduct.image}
              alt={heroProduct.name}
              className="h-full min-h-[300px] w-full object-cover opacity-90"
            />
          ) : (
            <div className="flex h-full min-h-[300px] items-center justify-center text-paper/40">
              <Package size={40} />
            </div>
          )}
          <div className="absolute bottom-4 left-4 right-4 border border-line bg-paper/95 px-4 py-3 text-sm">
            <p className="font-medium text-forest">Shop smarter. Spend better.</p>
            <p className="mt-0.5 text-xs text-muted">
              Free neighborhood delivery on orders above ₹500 after discounts.
            </p>
          </div>
        </div>
      </section>

      {error && (
        <div className="mt-8">
          <ErrorState message={error} onRetry={load} />
        </div>
      )}
      {loading && (
        <div className="mt-8">
          <LoadingState cards={4} label="Loading the market" />
        </div>
      )}

      {!loading && !error && (
        <>
          <section className="mt-12">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="kicker">Aisles</p>
                <h2 className="mt-1 font-serif text-3xl">Shop by what you need</h2>
              </div>
              <Link to="/shop" className="text-sm text-forest hover:underline">
                All products
              </Link>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
              {categories.map((category) => {
                const sample = catalog.find((product) => product.category === category.name);
                const imgSrc = category.image || sample?.image;
                return (
                  <Link
                    key={category.name}
                    to={`/category/${category.slug || slugify(category.name)}`}
                    className="panel group overflow-hidden transition hover:border-sage"
                  >
                    <div className="aspect-[5/3] overflow-hidden bg-paper">
                      {imgSrc && (
                        <img
                          src={imgSrc}
                          alt={category.name}
                          className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                        />
                      )}
                    </div>
                    <div className="flex items-baseline justify-between gap-2 p-3">
                      <div>
                        <p className="font-medium">{category.name}</p>
                        <p className="text-xs text-muted">{category.count} items</p>
                      </div>
                      {category.minPrice != null && (
                        <span className="text-xs text-sage">From {formatINR(category.minPrice)}</span>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

          {!catalog.length && (
            <div className="mt-10">
              <EmptyState
                title="The shelves are empty"
                text="Seed the local catalog, then refresh."
                action="Open the shop"
                to="/shop"
              />
            </div>
          )}

          <Rail
            kicker="This week"
            title="This week's picks"
            text="Seasonal produce and pantry staples highlighted by the store counter."
            products={picks.length ? picks : catalog.slice(0, 4)}
            to="/shop?sort=popular"
          />
          <Rail
            kicker="Unit price"
            title="Best value"
            text="Sorted by the lowest comparable unit price in the live catalog."
            products={value}
            to="/shop?sort=best_value"
          />
          <Rail
            kicker="Often chosen"
            title="Best sellers"
            products={sellers}
            to="/shop?sort=popular"
          />
          <Rail
            kicker="Staples"
            title="Everyday essentials"
            products={essentials}
            to="/shop?essentials=true"
          />

          <section className="mt-14 grid gap-6 border border-line bg-forest px-6 py-10 text-paper md:grid-cols-[1.2fr_0.8fr] md:px-10">
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-paper/60">Signature feature</p>
              <h2 className="mt-2 font-serif text-4xl">Smart Basket</h2>
              <p className="mt-3 max-w-lg text-sm leading-6 text-paper/80">
                Name a budget, pick your aisles, and let QuickCart assemble a practical grocery basket from real in-stock inventory. Swap items, exclude brands, or adjust quantities before adding to your cart.
              </p>
              <Link to="/smart-basket" className="btn mt-6 bg-paper text-forest hover:bg-card">
                Build a basket
              </Link>
            </div>
            <ol className="space-y-3 border-t border-white/15 pt-5 text-sm text-paper/85 md:border-l md:border-t-0 md:pl-8 md:pt-0">
              <li>1. Set the amount you want to spend or pick a quick preset.</li>
              <li>2. Choose aisles, must-have staples, and items to exclude.</li>
              <li>3. Swap, adjust quantities, and add the whole basket to your cart.</li>
            </ol>
          </section>
        </>
      )}
    </div>
  );
}
