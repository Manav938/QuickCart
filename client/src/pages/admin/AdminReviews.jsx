import { useEffect, useState } from 'react';
import { Star, Trash2 } from 'lucide-react';
import { deleteAdminReview, listAdminReviews } from '../../api/adminApi.js';
import { ConfirmDialog } from '../../components/admin/ConfirmDialog.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { ErrorState } from '../../components/ErrorState.jsx';
import { LoadingState } from '../../components/LoadingState.jsx';
import { useNotify } from '../../context/NotificationContext.jsx';

export default function AdminReviews() {
  const notify = useNotify();
  const [reviews, setReviews] = useState([]);
  const [search, setSearch] = useState('');
  const [minRating, setMinRating] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  function load() {
    setLoading(true);
    setError('');
    listAdminReviews({ search, minRating })
      .then((d) => setReviews(d.reviews || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    const timer = setTimeout(load, 180);
    return () => clearTimeout(timer);
  }, [search, minRating]);

  async function removeReview() {
    if (!confirmTarget) return;
    setBusy(true);
    try {
      await deleteAdminReview(confirmTarget.productId, confirmTarget._id);
      notify('Review removed.');
      setConfirmTarget(null);
      load();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="kicker">Moderation</p>
        <h1 className="font-serif text-4xl">Reviews &amp; ratings</h1>
      </div>

      <div className="flex flex-wrap gap-3">
        <input
          className="field max-w-sm"
          placeholder="Search product, author, or comment…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="field w-auto"
          value={minRating}
          onChange={(e) => setMinRating(e.target.value)}
        >
          <option value="">All ratings</option>
          <option value="4">4 stars &amp; up</option>
          <option value="3">3 stars &amp; up</option>
        </select>
      </div>

      {loading && <LoadingState label="Loading customer reviews…" />}
      {error && <ErrorState message={error} onRetry={load} />}
      {!loading && !error && reviews.length === 0 && (
        <EmptyState
          title="No written reviews yet"
          text="Customer reviews submitted on product pages appear here for moderation."
        />
      )}

      {!loading && !error && reviews.length > 0 && (
        <div className="space-y-3">
          {reviews.map((rev) => (
            <article key={rev._id} className="panel flex flex-wrap items-start justify-between gap-4 p-4 text-sm">
              <div className="flex items-start gap-3">
                <img src={rev.productImage} alt="" className="h-12 w-12 bg-paper object-cover" />
                <div>
                  <p className="font-medium">
                    {rev.productName}{' '}
                    <span className="ml-1 inline-flex items-center gap-1 text-xs text-forest">
                      <Star size={12} className="fill-terracotta text-terracotta" /> {rev.rating}/5
                    </span>
                  </p>
                  <p className="text-xs text-muted">
                    By {rev.authorName} · {new Date(rev.createdAt).toLocaleString()}
                  </p>
                  {rev.comment && <p className="mt-1.5 text-ink">{rev.comment}</p>}
                </div>
              </div>
              <button
                type="button"
                className="btn-quiet text-xs text-terracotta"
                onClick={() => setConfirmTarget(rev)}
              >
                <Trash2 size={14} /> Remove
              </button>
            </article>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title="Remove customer review?"
        message="The product's average rating and review count will recalculate automatically."
        confirmLabel="Remove review"
        busy={busy}
        onConfirm={removeReview}
        onCancel={() => setConfirmTarget(null)}
      />
    </div>
  );
}
