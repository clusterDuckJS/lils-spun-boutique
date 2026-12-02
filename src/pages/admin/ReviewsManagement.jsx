import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  MessageSquareHeart,
  Search,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Trash2,
  Star,
  Clock,
  Eye,
  Mail,
  AlertTriangle,
  Database,
  Loader2
} from 'lucide-react';
import { useProducts } from '../../context/ProductContext';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useToast } from '../../context/ToastContext';
import {
  REVIEW_STATUSES,
  getAllReviewsForAdmin,
  moderateReview,
  deleteReview
} from '../../services/reviewService';
import { resolveAssetUrl } from '../../components/ImageWithFallback';

function formatDateTime(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return iso;
  }
}

export default function ReviewsManagement({ onPendingCountChange }) {
  const { products, refreshProducts } = useProducts();
  const { adminUser } = useAdminAuth();
  const { showToast } = useToast();

  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tableMissing, setTableMissing] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'pending' | 'approved' | 'rejected'
  const [productFilter, setProductFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const productsById = useMemo(() => {
    const map = new Map();
    products.forEach((p) => map.set(p.id, p));
    return map;
  }, [products]);

  const loadReviews = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await getAllReviewsForAdmin();
      setReviews(res.reviews || []);
      setTableMissing(Boolean(res.tableMissing));

      const pendingCount = (res.reviews || []).filter((r) => r.status === 'pending').length;
      if (typeof onPendingCountChange === 'function') {
        onPendingCountChange(pendingCount);
      }
    } catch (err) {
      console.error('Error loading admin reviews:', err);
      showToast('Failed to load client reviews', 'error');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [onPendingCountChange, showToast]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const stats = useMemo(() => {
    const pending = reviews.filter((r) => r.status === 'pending').length;
    const approvedList = reviews.filter((r) => r.status === 'approved');
    const rejected = reviews.filter((r) => r.status === 'rejected').length;
    const avgApproved =
      approvedList.length > 0
        ? (approvedList.reduce((sum, r) => sum + Number(r.rating || 0), 0) / approvedList.length).toFixed(1)
        : '—';

    return {
      total: reviews.length,
      pending,
      approved: approvedList.length,
      rejected,
      avgApproved
    };
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    const statusPriority = { pending: 0, approved: 1, rejected: 2 };

    return reviews
      .filter((r) => {
        if (statusFilter !== 'all' && r.status !== statusFilter) return false;
        if (productFilter !== 'all' && r.productId !== productFilter) return false;

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const linkedProduct = productsById.get(r.productId);
          const pName = (linkedProduct?.name || r.productName || '').toLowerCase();
          return (
            pName.includes(q) ||
            r.reviewerName.toLowerCase().includes(q) ||
            r.reviewerEmail.toLowerCase().includes(q) ||
            r.title.toLowerCase().includes(q) ||
            r.comment.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (statusFilter === 'all') {
          const pa = statusPriority[a.status] ?? 9;
          const pb = statusPriority[b.status] ?? 9;
          if (pa !== pb) return pa - pb;
        }
        return new Date(b.createdAt) - new Date(a.createdAt);
      });
  }, [reviews, statusFilter, productFilter, searchQuery, productsById]);

  const handleModerate = async (review, nextStatus) => {
    setBusyId(review.id);
    try {
      const res = await moderateReview(review, nextStatus, {
        adminEmail: adminUser?.email || 'Admin'
      });

      if (!res.success) {
        showToast(res.error || 'Could not update review status.', 'error');
        return;
      }

      await loadReviews(true);
      await refreshProducts();

      if (nextStatus === 'approved') {
        showToast(`Review by ${review.reviewerName} approved and published to storefront!`, 'success');
      } else if (nextStatus === 'rejected') {
        showToast(`Review by ${review.reviewerName} hidden from storefront.`, 'info');
      } else {
        showToast(`Review moved back to Pending Approval.`, 'info');
      }
    } catch (err) {
      showToast(`Moderation error: ${err.message}`, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    try {
      const res = await deleteReview(deleteTarget);
      if (!res.success) {
        showToast(res.error || 'Failed to delete review.', 'error');
        return;
      }

      showToast(`Review by ${deleteTarget.reviewerName} permanently deleted.`, 'info');
      setDeleteTarget(null);
      await loadReviews(true);
      await refreshProducts();
    } catch (err) {
      showToast(`Delete failed: ${err.message}`, 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-brand-rose font-semibold mb-1">
            <MessageSquareHeart className="w-4 h-4" />
            <span>Moderation &amp; Trust</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl text-brand-navy font-normal">
            Client Reviews &amp; Ratings
          </h1>
          <p className="text-xs sm:text-sm text-brand-muted font-light mt-0.5">
            Approve client-submitted product reviews before they appear on the boutique storefront.
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadReviews()}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-brand-border hover:border-brand-navy text-xs font-semibold text-brand-navy rounded-xl shadow-2xs hover:shadow-xs transition-all self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-brand-rose' : 'text-brand-navy'}`} />
          <span>Refresh Reviews</span>
        </button>
      </div>

      {/* Missing Supabase Table Notice */}
      {tableMissing && (
        <div className="p-4 sm:p-5 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-3">
          <Database className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-900 space-y-1">
            <p className="font-semibold">
              Supabase &ldquo;product_reviews&rdquo; table not detected yet
            </p>
            <p className="leading-relaxed">
              Run <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono text-[11px]">supabase_product_reviews.sql</code> in your Supabase SQL Editor so client reviews persist across all browsers and devices. Currently displaying browser-local reviews.
            </p>
          </div>
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-brand-border shadow-2xs">
          <div className="flex items-center justify-between text-brand-muted mb-2">
            <span className="text-xs uppercase tracking-wider font-semibold">Pending Approval</span>
            <Clock className={`w-4 h-4 ${stats.pending > 0 ? 'text-amber-500' : 'text-brand-muted'}`} />
          </div>
          <p className="font-serif text-2xl sm:text-3xl text-brand-navy">{stats.pending}</p>
          <p className="text-[11px] text-amber-700 mt-1 font-light">
            {stats.pending > 0 ? 'Awaiting your moderation' : 'All caught up'}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-brand-border shadow-2xs">
          <div className="flex items-center justify-between text-brand-muted mb-2">
            <span className="text-xs uppercase tracking-wider font-semibold">Approved &amp; Live</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="font-serif text-2xl sm:text-3xl text-brand-navy">{stats.approved}</p>
          <p className="text-[11px] text-emerald-700 mt-1 font-light">
            Visible on product pages
          </p>
        </div>

        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-brand-border shadow-2xs">
          <div className="flex items-center justify-between text-brand-muted mb-2">
            <span className="text-xs uppercase tracking-wider font-semibold">Rejected / Hidden</span>
            <XCircle className="w-4 h-4 text-red-500" />
          </div>
          <p className="font-serif text-2xl sm:text-3xl text-brand-navy">{stats.rejected}</p>
          <p className="text-[11px] text-brand-muted mt-1 font-light">
            Not shown on storefront
          </p>
        </div>

        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-brand-border shadow-2xs">
          <div className="flex items-center justify-between text-brand-muted mb-2">
            <span className="text-xs uppercase tracking-wider font-semibold">Avg. Approved</span>
            <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
          </div>
          <p className="font-serif text-2xl sm:text-3xl text-brand-navy">{stats.avgApproved}</p>
          <p className="text-[11px] text-brand-muted mt-1 font-light">
            Out of 5.0 stars
          </p>
        </div>
      </div>

      {/* Filters & Search Bar */}
      <div className="bg-white rounded-2xl p-4 border border-brand-border shadow-2xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-brand-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by product, patron name, email, or review text..."
              className="w-full pl-10 pr-4 py-2 bg-brand-ivory/40 border border-brand-border rounded-xl text-xs sm:text-sm text-brand-navy placeholder-brand-muted/60 focus:outline-none focus:border-brand-rose"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-brand-muted hover:text-brand-navy"
              >
                Clear
              </button>
            )}
          </div>

          {/* Product Filter */}
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs text-brand-muted font-medium">Product:</span>
            <select
              value={productFilter}
              onChange={(e) => setProductFilter(e.target.value)}
              className="px-3 py-1.5 bg-brand-ivory/50 border border-brand-border rounded-xl text-xs text-brand-navy focus:outline-none focus:border-brand-rose max-w-[240px]"
            >
              <option value="all">All Products</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Status Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-1 border-t border-brand-border/60">
          {[
            { key: 'all', label: `All Reviews (${stats.total})` },
            { key: 'pending', label: `Pending Approval (${stats.pending})` },
            { key: 'approved', label: `Approved (${stats.approved})` },
            { key: 'rejected', label: `Rejected (${stats.rejected})` }
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-colors ${
                statusFilter === tab.key
                  ? 'bg-brand-navy text-brand-champagne shadow-2xs'
                  : 'bg-brand-ivory/60 text-brand-navy hover:bg-brand-ivory border border-brand-border'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Reviews List */}
      <div className="bg-white rounded-3xl border border-brand-border shadow-luxury overflow-hidden">
        <div className="px-6 py-4 border-b border-brand-border bg-brand-ivory/40 flex items-center justify-between">
          <p className="text-xs uppercase tracking-wider font-semibold text-brand-navy">
            Showing {filteredReviews.length} of {reviews.length} Client Reviews
          </p>
        </div>

        {loading ? (
          <div className="py-16 text-center text-xs text-brand-muted flex flex-col items-center gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-brand-rose" />
            <span>Loading client reviews...</span>
          </div>
        ) : filteredReviews.length === 0 ? (
          <div className="text-center py-16 px-4">
            <div className="w-14 h-14 rounded-2xl bg-brand-ivory border border-brand-border flex items-center justify-center mx-auto mb-3 text-brand-muted">
              <MessageSquareHeart className="w-6 h-6" />
            </div>
            <h3 className="font-serif text-lg text-brand-navy font-normal mb-1">
              {reviews.length === 0 ? 'No client reviews submitted yet' : 'No matching reviews found'}
            </h3>
            <p className="text-xs text-brand-muted max-w-sm mx-auto font-light">
              {reviews.length === 0
                ? 'When clients submit ratings and reviews on product pages, they will appear here for your approval before going live.'
                : 'Try clearing your search or changing the status/product filter.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-brand-border">
            {filteredReviews.map((review) => {
              const linkedProduct = productsById.get(review.productId);
              const productName = linkedProduct?.name || review.productName || review.productId;
              const productImage = linkedProduct?.images?.[0] ? resolveAssetUrl(linkedProduct.images[0]) : null;
              const statusMeta = REVIEW_STATUSES[review.status] || REVIEW_STATUSES.pending;
              const isBusy = busyId === review.id;

              return (
                <div
                  key={review.id}
                  className="p-5 sm:p-6 hover:bg-brand-ivory/25 transition-colors space-y-4"
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    {/* Left: Product & Review Content */}
                    <div className="flex items-start gap-4 flex-1 min-w-0">
                      {productImage && (
                        <div className="w-16 h-20 rounded-xl overflow-hidden bg-brand-ivory border border-brand-border shrink-0 hidden sm:block">
                          <img
                            src={productImage}
                            alt={productName}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}

                      <div className="flex-1 min-w-0 space-y-2">
                        {/* Status + Stars + Product */}
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${statusMeta.badgeClass}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
                            <span>{statusMeta.label}</span>
                          </span>

                          <div className="inline-flex items-center gap-0.5 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200/70">
                            {[1, 2, 3, 4, 5].map((s) => (
                              <Star
                                key={s}
                                className={`w-3 h-3 ${
                                  s <= review.rating
                                    ? 'fill-amber-400 text-amber-400'
                                    : 'text-amber-200'
                                }`}
                              />
                            ))}
                            <span className="ml-1 text-[11px] font-semibold text-brand-navy">
                              {review.rating}/5
                            </span>
                          </div>

                          <span className="text-xs font-medium text-brand-navy truncate">
                            on{' '}
                            {linkedProduct ? (
                              <Link
                                to={`/products/${linkedProduct.slug}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-brand-rose hover:underline inline-flex items-center gap-1"
                              >
                                <span>{productName}</span>
                                <Eye className="w-3 h-3" />
                              </Link>
                            ) : (
                              <span>{productName}</span>
                            )}
                          </span>
                        </div>

                        {/* Review Title & Body */}
                        {review.title && (
                          <h3 className="font-serif text-base text-brand-navy font-medium">
                            {review.title}
                          </h3>
                        )}
                        <p className="text-xs sm:text-sm text-brand-text/85 leading-relaxed whitespace-pre-line">
                          {review.comment}
                        </p>

                        {/* Reviewer Metadata */}
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-brand-muted pt-1">
                          <span>
                            By <strong className="text-brand-navy">{review.reviewerName}</strong>
                          </span>
                          {review.reviewerEmail && (
                            <span className="inline-flex items-center gap-1">
                              <Mail className="w-3 h-3" />
                              <span>{review.reviewerEmail}</span>
                            </span>
                          )}
                          <span>Submitted {formatDateTime(review.createdAt)}</span>
                          {review.reviewedAt && (
                            <span className="text-brand-navy/70">
                              • Moderated {formatDateTime(review.reviewedAt)}
                              {review.reviewedBy ? ` by ${review.reviewedBy}` : ''}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right: Moderation Actions */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0 lg:justify-end pt-2 lg:pt-0 border-t lg:border-t-0 border-brand-border/60">
                      {review.status !== 'approved' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleModerate(review, 'approved')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold shadow-2xs transition-colors"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{isBusy ? 'Saving...' : 'Approve & Publish'}</span>
                        </button>
                      )}

                      {review.status !== 'rejected' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleModerate(review, 'rejected')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-amber-50 border border-brand-border hover:border-amber-300 disabled:opacity-50 text-brand-navy text-xs font-semibold transition-colors"
                        >
                          <XCircle className="w-3.5 h-3.5 text-amber-600" />
                          <span>{review.status === 'approved' ? 'Hide / Reject' : 'Reject'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setDeleteTarget(review)}
                        className="p-2 rounded-xl text-brand-muted hover:text-red-600 hover:bg-red-50 transition-colors"
                        title="Delete review permanently"
                        aria-label="Delete review"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-brand-navy/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-luxury border border-brand-border text-center space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-serif text-lg text-brand-navy font-normal">
                Delete Client Review?
              </h3>
              <p className="text-xs text-brand-muted mt-1 leading-relaxed">
                Are you sure you want to permanently remove the review submitted by{' '}
                <strong className="text-brand-navy">{deleteTarget.reviewerName}</strong>?
              </p>
            </div>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={busyId === deleteTarget.id}
                className="px-5 py-2.5 bg-brand-ivory hover:bg-brand-border text-xs font-semibold text-brand-navy rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={busyId === deleteTarget.id}
                className="px-6 py-2.5 bg-red-600 hover:bg-red-700 text-xs font-semibold text-white rounded-xl shadow-md transition-colors"
              >
                {busyId === deleteTarget.id ? 'Deleting...' : 'Yes, Delete Review'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
