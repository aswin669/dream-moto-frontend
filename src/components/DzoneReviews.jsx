'use client';

import { useEffect, useRef, useState } from 'react';
import { getProductReviews, submitProductReview } from '@/lib/reviewsApi';

const LABELS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

function StarRow({ value, size = 16 }) {
  const v = Math.max(0, Math.min(5, Number(value) || 0));
  return (
    <span className="dzr-stars" style={{ '--size': `${size}px` }} aria-label={`${v.toFixed(1)} out of 5 stars`} role="img">
      <span className="dzr-stars-fill" style={{ width: `${(v / 5) * 100}%` }}>★★★★★</span>
      ★★★★★
    </span>
  );
}

function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * Ratings & reviews for one product on the D-Zone product page: the average,
 * a 5-to-1 star breakdown, approved reviews, and a form to write one. New
 * reviews wait for admin approval (Admin → Reports) before they show.
 */
export default function DzoneReviews({ product, user, initialReviews = null }) {
  // initialReviews: approved reviews loaded on the server for this product, so
  // they're in the first HTML (and match the page's structured data).
  const [reviews, setReviews] = useState(() => (Array.isArray(initialReviews) ? initialReviews : []));
  const [loading, setLoading] = useState(!Array.isArray(initialReviews));
  const skipFirstFetchRef = useRef(Array.isArray(initialReviews));
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [name, setName] = useState('');
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (skipFirstFetchRef.current) {
      skipFirstFetchRef.current = false;
      return undefined;
    }
    let active = true;
    setLoading(true);
    setLoadError('');
    getProductReviews(product.id)
      .then((list) => active && setReviews(list))
      .catch((e) => active && setLoadError(e instanceof Error ? e.message : 'Could not load reviews.'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [product.id, attempt]);

  // A different product starts with a fresh form.
  useEffect(() => {
    setFormOpen(false);
    setSubmitted(false);
    setRating(0);
    setTitle('');
    setComment('');
    setFormError('');
  }, [product.id]);

  const count = reviews.length;
  const average = count
    ? reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / count
    : Number(product.rating) || 0;
  const breakdown = [5, 4, 3, 2, 1].map((star) => ({
    star,
    n: reviews.filter((r) => Math.round(Number(r.rating)) === star).length,
  }));

  const submit = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!rating) {
      setFormError('Please choose a star rating.');
      return;
    }
    if (!comment.trim()) {
      setFormError('Please write a few words about the product.');
      return;
    }
    setSending(true);
    try {
      await submitProductReview(product.id, {
        rating,
        title: title.trim() || undefined,
        comment: comment.trim(),
        authorName: user ? undefined : name.trim() || undefined,
      });
      setSubmitted(true);
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not send your review. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const shown = hover || rating;

  return (
    <section className="dzr" id="dz-reviews" aria-labelledby="dzr-title">
      <div className="dzr-summary">
        <h2 id="dzr-title">Customer reviews</h2>
        <div className="dzr-avg">
          <StarRow value={average} size={20} />
          <span>{count ? `${average.toFixed(1)} out of 5` : 'No ratings yet'}</span>
        </div>
        {count > 0 && (
          <p className="dzr-total">
            {count} {count === 1 ? 'review' : 'reviews'}
          </p>
        )}
        {count > 0 && (
          <ul className="dzr-bars">
            {breakdown.map(({ star, n }) => (
              <li key={star}>
                <span>{star} star</span>
                <span className="dzr-bar"><span style={{ width: `${(n / count) * 100}%` }} /></span>
                <span>{Math.round((n / count) * 100)}%</span>
              </li>
            ))}
          </ul>
        )}

        <div className="dzr-cta">
          <h3>Review this product</h3>
          <p>Share your thoughts with other customers.</p>
          {submitted ? (
            <p className="dzr-thanks" role="status">
              Thank you! Your review has been sent and will appear here once it is approved.
            </p>
          ) : (
            <button type="button" className="dzr-write" onClick={() => setFormOpen((o) => !o)} aria-expanded={formOpen}>
              {formOpen ? 'Cancel' : 'Write a review'}
            </button>
          )}
        </div>
      </div>

      <div className="dzr-main">
        {formOpen && (
          <form className="dzr-form" onSubmit={submit} noValidate>
            <h3>Write a review</h3>
            <fieldset className="dzr-pick">
              <legend>Overall rating *</legend>
              <div className="dzr-pick-row" onMouseLeave={() => setHover(0)}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <label key={n} className={n <= shown ? 'on' : ''} onMouseEnter={() => setHover(n)}>
                    <input
                      type="radio"
                      name="dzr-rating"
                      value={n}
                      checked={rating === n}
                      onChange={() => { setRating(n); setFormError(''); }}
                    />
                    <span aria-hidden="true">★</span>
                    <span className="dzr-sr">{n} {n === 1 ? 'star' : 'stars'}</span>
                  </label>
                ))}
                <span className="dzr-pick-label">{LABELS[shown]}</span>
              </div>
            </fieldset>
            <label className="dzr-field">
              <span>Title</span>
              <input value={title} maxLength={150} onChange={(e) => setTitle(e.target.value)} placeholder="Sum it up in a few words" />
            </label>
            <label className="dzr-field">
              <span>Your review *</span>
              <textarea
                value={comment}
                maxLength={3000}
                rows={4}
                onChange={(e) => { setComment(e.target.value); setFormError(''); }}
                placeholder="What did you like or dislike? How did you use it?"
              />
            </label>
            {user ? (
              <p className="dzr-as">Posting as <b>{user.name || user.email}</b></p>
            ) : (
              <label className="dzr-field">
                <span>Your name</span>
                <input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder="Shown with your review" />
              </label>
            )}
            {formError && <p className="dzr-error" role="alert">{formError}</p>}
            <div className="dzr-actions">
              <button type="submit" className="dzr-submit" disabled={sending}>
                {sending ? 'Sending…' : 'Submit review'}
              </button>
              <small>Reviews are checked by our team before they appear.</small>
            </div>
          </form>
        )}

        {loading ? (
          <p className="dzr-muted">Loading reviews…</p>
        ) : loadError ? (
          <p className="dzr-muted">
            Couldn&apos;t load reviews.{' '}
            <button type="button" className="dzr-link" onClick={() => setAttempt((n) => n + 1)}>Try again</button>
          </p>
        ) : count === 0 ? (
          !formOpen && <p className="dzr-muted">No reviews yet. Be the first to share your thoughts.</p>
        ) : (
          <ul className="dzr-list">
            {reviews.map((r) => {
              const author = r.authorName || r.customerName || r.user?.name || 'Verified Customer';
              return (
                <li key={r.id} className="dzr-item">
                  <div className="dzr-author">
                    <span className="dzr-avatar" aria-hidden="true">{author.trim().charAt(0).toUpperCase()}</span>
                    <b>{author}</b>
                  </div>
                  <div className="dzr-head">
                    <StarRow value={r.rating} size={14} />
                    {r.title && <b>{r.title}</b>}
                  </div>
                  {/* Server (UTC) and browser time zones can differ by a day. */}
                  {r.createdAt && <p className="dzr-date" suppressHydrationWarning>Reviewed on {formatDate(r.createdAt)}</p>}
                  <p className="dzr-text">{r.comment}</p>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
