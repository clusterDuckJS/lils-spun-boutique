import React, { useState, useEffect, useMemo } from 'react';
import {
  Star,
  MessageSquarePlus,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  Loader2,
  Send,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  getApprovedReviewsForProduct,
  submitProductReview,
  computeProductRatingSummary
} from '../services/reviewService';

const STAR_LABELS = {
  1: 'Needs Improvement',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Exceptional'
};

function formatReviewDate(isoString) {
  if (!isoString) return '';
  try {
    return new Date(isoString).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  } catch {
    return '';
  }
}

function getInitials(name) {
  const parts = String(name || 'B P').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'BP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function ProductReviewsSection({ product, onSummaryChange }) {
  const { user, profile } = useAuth();
  const { addToast } = useToast();

  const [approvedReviews, setApprovedReviews] = useState([]);
  const [loadingReviews, setLoadingReviews] = useState(true);

  // Form visibility & submission states
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [reviewerName, setReviewerName] = useState('');
  const [reviewerEmail, setReviewerEmail] = useState('');
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState(false);

  // Pre-fill signed-in patron details
  useEffect(() => {
    if (profile?.fullName && !reviewerName) {
      setReviewerName(profile.fullName);
    }
    if ((user?.email || profile?.email) && !reviewerEmail) {
      setReviewerEmail(user?.email || profile?.email || '');
    }
  }, [profile, user]);

  // Load approved reviews whenever product changes
  useEffect(() => {
    let active = true;
    async function load() {
      if (!product?.id) return;
      setLoadingReviews(true);
      setIsFormOpen(false);
      setSubmittedNotice(false);
      setFormError('');
      try {
        const { reviews } = await getApprovedReviewsForProduct(product.id);
        if (active) {
          setApprovedReviews(reviews);
        }
      } finally {
        if (active) setLoadingReviews(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [product?.id]);

  const effectiveSummary = useMemo(() => {
    return computeProductRatingSummary(product?.id, approvedReviews);
  }, [product?.id, approvedReviews]);

  useEffect(() => {
    if (typeof onSummaryChange === 'function' && !loadingReviews) {
      onSummaryChange(effectiveSummary);
    }
  }, [effectiveSummary, loadingReviews, onSummaryChange]);

  // Star breakdown for approved written reviews
  const starBreakdown = useMemo(() => {
    const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    approvedReviews.forEach((r) => {
      const s = Math.min(5, Math.max(1, Math.round(Number(r.rating || 5))));
      counts[s] += 1;
    });
    return counts;
  }, [approvedReviews]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!reviewerName.trim()) {
      setFormError('Please enter your name so our boutique team knows who wrote this review.');
      return;
    }
    if (comment.trim().length < 5) {
      setFormError('Please share a few words about your experience (at least 5 characters).');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await submitProductReview({
        productId: product.id,
        productName: product.name,
        userId: user?.id || null,
        reviewerName: reviewerName.trim(),
        reviewerEmail: reviewerEmail.trim(),
        rating,
        title: title.trim(),
        comment: comment.trim()
      });

      if (!res.success) {
        setFormError(res.error || 'Could not submit your review. Please try again.');
        return;
      }

      setTitle('');
      setComment('');
      setRating(5);
      setIsFormOpen(false);
      setSubmittedNotice(true);
      addToast({
        title: 'Review Submitted',
        message: 'Thank you! Your review will appear once approved by our boutique team.',
        type: 'info'
      });
    } catch (err) {
      setFormError(err.message || 'An unexpected error occurred while submitting your review.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeStarValue = hoverRating || rating;
  const displayRating = effectiveSummary.reviewsCount > 0 ? effectiveSummary.rating : null;

  return (
    <section
      id="customer-reviews"
      className="mt-16 pt-12 border-t border-brand-border/60 scroll-mt-24"
      aria-labelledby="reviews-section-heading"
    >
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <span className="text-xs uppercase tracking-luxury text-brand-rose font-semibold block mb-1">
            Patron Impressions
          </span>
          <h2
            id="reviews-section-heading"
            className="font-serif text-2xl sm:text-3xl text-brand-navy font-normal"
          >
            Client Reviews &amp; Ratings
          </h2>
        </div>

        <button
          type="button"
          onClick={() => {
            setIsFormOpen((prev) => !prev);
            setFormError('');
          }}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-brand-navy hover:bg-brand-navy-light text-brand-ivory rounded-xl text-xs uppercase tracking-widest font-semibold shadow-soft transition-all self-start sm:self-auto"
        >
          {isFormOpen ? (
            <>
              <X className="w-4 h-4 text-brand-champagne" />
              <span>Close Form</span>
            </>
          ) : (
            <>
              <MessageSquarePlus className="w-4 h-4 text-brand-champagne" />
              <span>Write a Review</span>
            </>
          )}
        </button>
      </div>

      {/* Pending Moderation Confirmation Banner */}
      {submittedNotice && (
        <div
          role="status"
          className="mb-8 p-4 sm:p-5 rounded-2xl bg-emerald-50/90 border border-emerald-200 flex items-start gap-3 animate-in fade-in duration-200"
        >
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <h3 className="font-serif text-base text-brand-navy font-medium">
              Thank you for sharing your review
            </h3>
            <p className="text-xs sm:text-sm text-emerald-800/90 mt-0.5 leading-relaxed">
              Your feedback has been submitted for moderation and will appear on this garment&apos;s page once approved by our boutique team.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSubmittedNotice(false)}
            className="p-1 text-emerald-700/70 hover:text-emerald-900 rounded-full transition-colors"
            aria-label="Dismiss notice"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Write a Review Form */}
      {isFormOpen && (
        <div className="mb-10 bg-white rounded-2xl border border-brand-border shadow-card p-6 sm:p-8 animate-in fade-in duration-200">
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-brand-border/60">
            <div>
              <h3 className="font-serif text-xl text-brand-navy font-normal">
                Share Your Experience
              </h3>
              <p className="text-xs text-brand-muted mt-0.5">
                Reviewing <span className="font-medium text-brand-navy">{product.name}</span>
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-ivory text-[11px] font-medium text-brand-muted border border-brand-border">
              <ShieldCheck className="w-3.5 h-3.5 text-brand-rose" />
              <span>Moderated by Boutique</span>
            </span>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
            {formError && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                {formError}
              </div>
            )}

            {/* Star Rating Selector */}
            <div>
              <label className="block text-xs uppercase tracking-wider font-semibold text-brand-navy mb-2">
                Your Rating *
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <div
                  className="inline-flex items-center gap-1.5 bg-brand-ivory/60 px-3.5 py-2 rounded-xl border border-brand-border"
                  onMouseLeave={() => setHoverRating(0)}
                >
                  {[1, 2, 3, 4, 5].map((starValue) => {
                    const filled = starValue <= activeStarValue;
                    return (
                      <button
                        key={starValue}
                        type="button"
                        onClick={() => setRating(starValue)}
                        onMouseEnter={() => setHoverRating(starValue)}
                        aria-label={`Rate ${starValue} out of 5 stars`}
                        className="p-0.5 transition-transform hover:scale-110 focus:outline-none"
                      >
                        <Star
                          className={`w-6 h-6 transition-colors ${
                            filled
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-brand-border hover:text-amber-300'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
                <span className="text-xs font-medium text-brand-navy">
                  {activeStarValue}/5 &mdash;{' '}
                  <span className="text-brand-rose">{STAR_LABELS[activeStarValue]}</span>
                </span>
              </div>
            </div>

            {/* Name & Email */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="review-author-name"
                  className="block text-xs uppercase tracking-wider font-semibold text-brand-navy mb-1.5"
                >
                  Your Name *
                </label>
                <input
                  id="review-author-name"
                  type="text"
                  required
                  maxLength={80}
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  placeholder="e.g., Ananya Nair"
                  className="w-full px-4 py-2.5 bg-brand-ivory/40 border border-brand-border rounded-xl text-xs sm:text-sm text-brand-navy placeholder-brand-muted/60 focus:outline-none focus:border-brand-navy"
                />
              </div>

              <div>
                <label
                  htmlFor="review-author-email"
                  className="block text-xs uppercase tracking-wider font-semibold text-brand-navy mb-1.5"
                >
                  Email Address <span className="font-normal text-brand-muted">(Optional, kept private)</span>
                </label>
                <input
                  id="review-author-email"
                  type="email"
                  maxLength={120}
                  value={reviewerEmail}
                  onChange={(e) => setReviewerEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-4 py-2.5 bg-brand-ivory/40 border border-brand-border rounded-xl text-xs sm:text-sm text-brand-navy placeholder-brand-muted/60 focus:outline-none focus:border-brand-navy"
                />
              </div>
            </div>

            {/* Review Headline */}
            <div>
              <label
                htmlFor="review-title"
                className="block text-xs uppercase tracking-wider font-semibold text-brand-navy mb-1.5"
              >
                Review Headline <span className="font-normal text-brand-muted">(Optional)</span>
              </label>
              <input
                id="review-title"
                type="text"
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Exquisite velvet drape & intricate zari finish"
                className="w-full px-4 py-2.5 bg-brand-ivory/40 border border-brand-border rounded-xl text-xs sm:text-sm text-brand-navy placeholder-brand-muted/60 focus:outline-none focus:border-brand-navy"
              />
            </div>

            {/* Review Comment */}
            <div>
              <label
                htmlFor="review-comment"
                className="block text-xs uppercase tracking-wider font-semibold text-brand-navy mb-1.5"
              >
                Your Review *
              </label>
              <textarea
                id="review-comment"
                rows={4}
                required
                maxLength={1200}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Tell fellow patrons about the fabric feel, craftsmanship, fit, and occasion styling..."
                className="w-full px-4 py-3 bg-brand-ivory/40 border border-brand-border rounded-xl text-xs sm:text-sm text-brand-navy placeholder-brand-muted/60 focus:outline-none focus:border-brand-navy resize-y"
              />
              <div className="flex items-center justify-between text-[11px] text-brand-muted mt-1.5">
                <span>Reviews are published after approval in the boutique Admin Console.</span>
                <span>{comment.length}/1200</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                disabled={isSubmitting}
                className="px-5 py-2.5 rounded-xl border border-brand-border text-xs font-semibold text-brand-navy hover:bg-brand-ivory transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-brand-navy hover:bg-brand-navy-light disabled:opacity-60 text-brand-ivory rounded-xl text-xs uppercase tracking-widest font-semibold shadow-soft transition-all"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-brand-champagne" />
                    <span>Submitting...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5 text-brand-champagne" />
                    <span>Submit Review</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Rating Overview + Approved Reviews Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Summary Card */}
        <div className="lg:col-span-4">
          <div className="bg-white rounded-2xl border border-brand-border p-6 shadow-2xs space-y-5">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200/70 flex flex-col items-center justify-center shrink-0">
                <span className="font-serif text-2xl font-semibold text-brand-navy leading-none">
                  {displayRating !== null ? displayRating : '—'}
                </span>
                <span className="text-[10px] uppercase tracking-wider text-amber-700 font-semibold mt-1">
                  out of 5
                </span>
              </div>
              <div>
                <div className="flex items-center gap-1 mb-1">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`w-4 h-4 ${
                        displayRating !== null && s <= Math.round(displayRating)
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-brand-border'
                      }`}
                    />
                  ))}
                </div>
                <p className="text-xs font-medium text-brand-navy">
                  {effectiveSummary.reviewsCount > 0
                    ? `Based on ${effectiveSummary.reviewsCount} ${
                        effectiveSummary.reviewsCount === 1 ? 'review' : 'reviews'
                      }`
                    : 'No reviews yet'}
                </p>
                {approvedReviews.length > 0 && (
                  <p className="text-[11px] text-brand-muted mt-0.5">
                    {approvedReviews.length} approved written{' '}
                    {approvedReviews.length === 1 ? 'review' : 'reviews'}
                  </p>
                )}
              </div>
            </div>

            {/* Star distribution for written approved reviews */}
            {approvedReviews.length > 0 && (
              <div className="pt-4 border-t border-brand-border/60 space-y-2">
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = starBreakdown[star] || 0;
                  const pct = Math.round((count / approvedReviews.length) * 100);
                  return (
                    <div key={star} className="flex items-center gap-2 text-xs">
                      <span className="w-7 text-brand-navy font-medium flex items-center gap-0.5">
                        {star}
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                      </span>
                      <div className="flex-1 h-2 bg-brand-ivory rounded-full overflow-hidden">
                        <div
                          className="h-full bg-amber-400 rounded-full transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-6 text-right text-[11px] text-brand-muted">{count}</span>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="pt-4 border-t border-brand-border/60 flex items-start gap-2 text-[11px] text-brand-muted leading-relaxed">
              <Sparkles className="w-3.5 h-3.5 text-brand-champagne shrink-0 mt-0.5" />
              <span>
                Every submitted review is verified and approved by our boutique team before appearing publicly.
              </span>
            </div>
          </div>
        </div>

        {/* Right Approved Reviews List */}
        <div className="lg:col-span-8">
          {loadingReviews ? (
            <div className="bg-white rounded-2xl border border-brand-border p-10 text-center text-xs text-brand-muted flex flex-col items-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-brand-rose" />
              <span>Loading approved client reviews...</span>
            </div>
          ) : approvedReviews.length === 0 ? (
            <div className="bg-white rounded-2xl border border-brand-border p-8 sm:p-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-brand-ivory border border-brand-border flex items-center justify-center mx-auto text-brand-champagne">
                <Star className="w-5 h-5 fill-amber-400 text-amber-400" />
              </div>
              <h3 className="font-serif text-lg text-brand-navy font-normal">
                {effectiveSummary.reviewsCount > 0
                  ? 'Share Your Written Impression'
                  : 'Be the First to Review This Piece'}
              </h3>
              <p className="text-xs sm:text-sm text-brand-muted max-w-md mx-auto font-light leading-relaxed">
                {effectiveSummary.reviewsCount > 0
                  ? `This garment holds a ${effectiveSummary.rating}/5 rating across ${effectiveSummary.reviewsCount} boutique patrons. Add a written review to help fellow shoppers choose.`
                  : 'Have you worn or gifted this garment? Share your thoughts on its craftsmanship, fabric, and fit.'}
              </p>
              {!isFormOpen && (
                <button
                  type="button"
                  onClick={() => setIsFormOpen(true)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand-ivory hover:bg-brand-blush/30 border border-brand-border text-brand-navy rounded-xl text-xs uppercase tracking-wider font-semibold transition-colors mt-2"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5 text-brand-rose" />
                  <span>Write a Review</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {approvedReviews.map((review) => (
                <article
                  key={review.id}
                  className="bg-white rounded-2xl border border-brand-border/80 p-5 sm:p-6 shadow-2xs space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-brand-navy text-brand-champagne flex items-center justify-center font-serif text-xs font-semibold shrink-0">
                        {getInitials(review.reviewerName)}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-brand-navy">
                            {review.reviewerName}
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                            <CheckCircle2 className="w-2.5 h-2.5" />
                            <span>Verified Review</span>
                          </span>
                        </div>
                        <span className="text-[11px] text-brand-muted">
                          {formatReviewDate(review.createdAt)}
                        </span>
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-0.5 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200/60"
                      aria-label={`Rated ${review.rating} out of 5 stars`}
                    >
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`w-3.5 h-3.5 ${
                            s <= review.rating
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-amber-200'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {review.title && (
                    <h4 className="font-serif text-base text-brand-navy font-medium">
                      {review.title}
                    </h4>
                  )}

                  <p className="text-xs sm:text-sm text-brand-text/85 leading-relaxed whitespace-pre-line">
                    {review.comment}
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
