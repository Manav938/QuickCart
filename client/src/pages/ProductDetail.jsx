import { useEffect, useState } from 'react';
import { Heart, Minus, Package, Plus, Star } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { addReview, getProduct } from '../api/productsApi.js';
import { ErrorState } from '../components/ErrorState.jsx';
import { LoadingState } from '../components/LoadingState.jsx';
import { ProductGrid } from '../components/ProductGrid.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useNotify } from '../context/NotificationContext.jsx';
import { useWishlist } from '../context/WishlistContext.jsx';
import { formatINR } from '../utils/currency.js';
import { slugify } from '../utils/slug.js';

export default function ProductDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { add, busyId } = useCart();
  const { wishedIds, toggle } = useWishlist();
  const notify = useNotify();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [qty, setQty] = useState(1);
  const [selectedImage, setSelectedImage] = useState('');
  const [imgFailed, setImgFailed] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  function load() {
    setError('');
    setData(null);
    setQty(1);
    setImgFailed(false);
    getProduct(id)
      .then((res) => {
        setData(res);
        setSelectedImage(res.product?.image || '');
      })
      .catch((err) => setError(err.message));
  }

  useEffect(() => {
    load();
  }, [id]);

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return <LoadingState label="Loading product…" />;

  const product = data.product;
  const out = product.stock <= 0;
  const wished = wishedIds.has(product._id);
  const images = [product.image, ...(product.gallery || [])].filter(Boolean);

  async function submitReview(event) {
    event.preventDefault();
    try {
      const next = await addReview(product._id, { rating: Number(rating), comment });
      setData((current) => ({ ...current, product: next.product || current.product }));
      setComment('');
      notify('Review saved.');
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  return (
    <div>
      <p className="text-sm text-muted">
        <Link to="/shop" className="hover:underline">Shop</Link>
        <span> / </span>
        <Link to={`/category/${slugify(product.category)}`} className="hover:underline">
          {product.category}
        </Link>
      </p>

      <div className="mt-4 grid gap-8 md:grid-cols-2">
        <div>
          <div className="panel overflow-hidden bg-paper">
            {!imgFailed && (selectedImage || product.image) ? (
              <img
                src={selectedImage || product.image}
                alt={product.name}
                className="aspect-square w-full object-cover"
                onError={() => setImgFailed(true)}
              />
            ) : (
              <div className="flex aspect-square w-full flex-col items-center justify-center gap-2 text-muted">
                <Package size={40} strokeWidth={1.4} />
                <span className="text-sm">{product.category}</span>
              </div>
            )}
          </div>
          {images.length > 1 && (
            <div className="mt-3 flex gap-2">
              {images.map((img, idx) => (
                <button
                  type="button"
                  key={`${img}-${idx}`}
                  onClick={() => {
                    setImgFailed(false);
                    setSelectedImage(img);
                  }}
                  className={`h-16 w-16 overflow-hidden border ${
                    selectedImage === img ? 'border-forest' : 'border-line'
                  }`}
                >
                  <img src={img} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="kicker">{product.brand}</p>
              <h1 className="mt-2 font-serif text-4xl leading-tight">{product.name}</h1>
            </div>
            <button
              type="button"
              onClick={() => toggle(product._id)}
              className="btn-line shrink-0 px-3 py-2"
              aria-label={wished ? 'Remove from wishlist' : 'Save to wishlist'}
            >
              <Heart size={16} fill={wished ? '#C76A4A' : 'none'} color={wished ? '#C76A4A' : '#283C2C'} />
              <span className="hidden sm:inline">{wished ? 'Saved' : 'Save'}</span>
            </button>
          </div>

          <p className="mt-2 text-sm text-muted">
            Package: {product.unit}
            {product.unitPriceLabel ? ` · ${product.unitPriceLabel}` : ''}
          </p>

          <div className="mt-4 flex items-baseline gap-3">
            <p className="text-3xl font-medium">{formatINR(product.price)}</p>
            {product.mrp > product.price && (
              <>
                <p className="text-sm text-muted line-through">{formatINR(product.mrp)}</p>
                <span className="bg-terracotta px-2 py-0.5 text-xs text-paper">
                  {product.discountPercent}% off
                </span>
              </>
            )}
          </div>

          {product.rating > 0 && (
            <p className="mt-3 inline-flex items-center gap-1.5 text-sm">
              <Star size={14} className="fill-terracotta text-terracotta" />
              <span>{product.rating.toFixed(1)}</span>
              <span className="text-muted">· {product.reviewCount || product.reviews?.length || 0} reviews</span>
            </p>
          )}

          <p className={`mt-3 text-sm ${out ? 'text-terracotta' : product.stock <= 5 ? 'text-terracotta' : 'text-sage'}`}>
            {out ? 'Currently out of stock' : `${product.stock} in stock`}
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center border border-line bg-card">
              <button
                type="button"
                className="px-3 py-2.5 hover:bg-paper disabled:opacity-40"
                disabled={out || qty <= 1}
                aria-label="Decrease quantity"
                onClick={() => setQty((n) => Math.max(1, n - 1))}
              >
                <Minus size={15} />
              </button>
              <span className="min-w-[2.5rem] text-center text-sm font-medium">{qty}</span>
              <button
                type="button"
                className="px-3 py-2.5 hover:bg-paper disabled:opacity-40"
                disabled={out || qty >= product.stock}
                aria-label="Increase quantity"
                onClick={() => setQty((n) => Math.min(product.stock, n + 1))}
              >
                <Plus size={15} />
              </button>
            </div>

            <button
              type="button"
              className="btn-primary flex-1 sm:flex-none sm:px-8"
              disabled={out || busyId === product._id}
              onClick={() => add(product, qty)}
            >
              {out ? 'Sold out' : `Add ${qty} to cart · ${formatINR(product.price * qty)}`}
            </button>
          </div>

          <p className="mt-6 text-sm leading-6 text-ink">{product.description}</p>

          <dl className="mt-6 divide-y divide-line border-t border-line text-sm">
            {product.origin && <Detail label="Origin" value={product.origin} />}
            {product.ingredients && <Detail label="Ingredients" value={product.ingredients} />}
            {product.nutritionalInfo && <Detail label="Nutrition" value={product.nutritionalInfo} />}
            {product.storageInstructions && <Detail label="Storage" value={product.storageInstructions} />}
          </dl>
        </div>
      </div>

      {data.alternatives?.length > 0 && (
        <section className="mt-14">
          <p className="kicker">Compare value</p>
          <h2 className="mt-1 font-serif text-3xl">Other choices in {product.category}</h2>
          <p className="mb-5 mt-1 text-sm text-muted">
            Ordered by comparable unit price where package sizes match.
          </p>
          <ProductGrid products={data.alternatives} />
        </section>
      )}

      {data.frequentlyBoughtTogether?.length > 0 && (
        <section className="mt-14">
          <p className="kicker">Paired together</p>
          <h2 className="mt-1 font-serif text-3xl">Often bought alongside</h2>
          <p className="mb-5 mt-1 text-sm text-muted">
            Derived from recent store orders and everyday pantry pairings.
          </p>
          <ProductGrid products={data.frequentlyBoughtTogether} />
        </section>
      )}

      <section className="mt-14 max-w-xl">
        <p className="kicker">Customer notes</p>
        <h2 className="mt-1 font-serif text-3xl">Reviews</h2>
        {(product.reviews || []).length === 0 && (
          <p className="mt-2 text-sm text-muted">No written reviews yet.</p>
        )}
        <ul className="mt-4 space-y-3">
          {(product.reviews || []).map((review) => (
            <li key={review._id || `${review.authorName}-${review.createdAt}`} className="panel p-4 text-sm">
              <p className="font-medium">
                {review.authorName} · {review.rating}/5
              </p>
              {review.comment && <p className="mt-1 text-muted">{review.comment}</p>}
            </li>
          ))}
        </ul>
        {user ? (
          <form onSubmit={submitReview} className="panel mt-5 space-y-3 p-4">
            <p className="text-sm font-medium">Write a review</p>
            <select className="field" value={rating} onChange={(e) => setRating(e.target.value)}>
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n} stars
                </option>
              ))}
            </select>
            <textarea
              className="field"
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="How was the quality, freshness, or value?"
            />
            <button className="btn-primary" type="submit">
              Save review
            </button>
          </form>
        ) : (
          <p className="mt-4 text-sm text-muted">
            <Link to="/login" className="text-forest underline">
              Sign in
            </Link>{' '}
            to leave a review.
          </p>
        )}
      </section>
    </div>
  );
}

function Detail({ label, value }) {
  return (
    <div className="grid grid-cols-[120px_1fr] gap-4 py-2.5">
      <dt className="text-muted">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
