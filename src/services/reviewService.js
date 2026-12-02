import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { products as canonicalProducts } from '../data/products';
import { updateProduct } from './productService';

const LOCAL_REVIEWS_KEY = 'lils_spun_product_reviews_v1';

export const REVIEW_STATUSES = {
  pending: {
    label: 'Pending Approval',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    dotClass: 'bg-amber-500'
  },
  approved: {
    label: 'Approved & Live',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-500'
  },
  rejected: {
    label: 'Rejected / Hidden',
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
    dotClass: 'bg-red-500'
  }
};

function isMissingTableError(error) {
  if (!error) return false;
  const msg = String(error.message || '').toLowerCase();
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    msg.includes('could not find the table') ||
    (msg.includes('relation') && msg.includes('does not exist'))
  );
}

export function normalizeReview(row) {
  if (!row) return null;
  const ratingNum = Number(row.rating || 5);
  return {
    id: String(row.id),
    productId: String(row.product_id ?? row.productId ?? ''),
    productName: row.product_name ?? row.productName ?? '',
    userId: row.user_id ?? row.userId ?? null,
    reviewerName: (row.reviewer_name ?? row.reviewerName ?? 'Boutique Patron').trim(),
    reviewerEmail: (row.reviewer_email ?? row.reviewerEmail ?? '').trim(),
    rating: Math.min(5, Math.max(1, Math.round(Number.isFinite(ratingNum) ? ratingNum : 5))),
    title: (row.title ?? '').trim(),
    comment: (row.comment ?? '').trim(),
    status: ['pending', 'approved', 'rejected'].includes(row.status) ? row.status : 'pending',
    reviewedBy: row.reviewed_by ?? row.reviewedBy ?? null,
    reviewedAt: row.reviewed_at ?? row.reviewedAt ?? null,
    createdAt: row.created_at ?? row.createdAt ?? new Date().toISOString(),
    updatedAt: row.updated_at ?? row.updatedAt ?? row.created_at ?? row.createdAt ?? new Date().toISOString()
  };
}

function getLocalReviews() {
  try {
    const raw = localStorage.getItem(LOCAL_REVIEWS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(normalizeReview).filter(Boolean) : [];
  } catch {
    return [];
  }
}

function saveLocalReviews(reviews) {
  try {
    localStorage.setItem(LOCAL_REVIEWS_KEY, JSON.stringify(reviews));
  } catch (err) {
    console.warn('Error saving local reviews:', err);
  }
}

function upsertLocalReview(review) {
  const normalized = normalizeReview(review);
  if (!normalized) return null;
  const current = getLocalReviews();
  const idx = current.findIndex((r) => r.id === normalized.id);
  if (idx >= 0) {
    current[idx] = normalized;
  } else {
    current.unshift(normalized);
  }
  saveLocalReviews(current);
  return normalized;
}

function removeLocalReview(reviewId) {
  const current = getLocalReviews().filter((r) => r.id !== String(reviewId));
  saveLocalReviews(current);
}

/**
 * Compute aggregate rating & review count for a product combining its
 * canonical catalog baseline (if one of the 8 core items) + approved reviews.
 */
export function computeProductRatingSummary(productId, approvedReviews = []) {
  const canonical = canonicalProducts.find((p) => p.id === String(productId));
  const baseCount = canonical ? Number(canonical.reviewsCount || 0) : 0;
  const baseRating = canonical ? Number(canonical.rating || 5.0) : 0;

  if (!Array.isArray(approvedReviews) || approvedReviews.length === 0) {
    return {
      rating: baseCount > 0 ? baseRating : 5.0,
      reviewsCount: baseCount
    };
  }

  const approvedSum = approvedReviews.reduce((sum, r) => sum + Number(r.rating || 0), 0);
  const totalCount = baseCount + approvedReviews.length;
  const weightedAvg = (baseRating * baseCount + approvedSum) / totalCount;

  return {
    rating: Math.round(weightedAvg * 10) / 10,
    reviewsCount: totalCount
  };
}

/**
 * Fetch ONLY approved reviews for a product (for public storefront).
 */
export async function getApprovedReviewsForProduct(productId) {
  if (!productId) return { reviews: [], tableMissing: false };

  let dbReviews = [];
  let tableMissing = false;
  let fetchedFromDb = false;

  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('product_reviews')
        .select('id, product_id, product_name, reviewer_name, rating, title, comment, status, created_at')
        .eq('product_id', String(productId))
        .eq('status', 'approved')
        .order('created_at', { ascending: false });

      if (!error && Array.isArray(data)) {
        dbReviews = data.map(normalizeReview).filter(Boolean);
        fetchedFromDb = true;
      } else if (error) {
        if (isMissingTableError(error)) {
          tableMissing = true;
        } else {
          console.warn('Notice fetching approved product reviews:', error.message);
        }
      }
    } catch (err) {
      console.warn('Exception fetching approved product reviews:', err);
    }
  }

  // In local/offline fallback (or when table hasn't been created yet), read approved local reviews
  if (!fetchedFromDb) {
    const localApproved = getLocalReviews()
      .filter((r) => r.productId === String(productId) && r.status === 'approved')
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return { reviews: localApproved, tableMissing };
  }

  return { reviews: dbReviews, tableMissing: false };
}

/**
 * Submit a new client review. Always created with status = 'pending' so an
 * administrator must approve it before it appears on the website.
 */
export async function submitProductReview({
  productId,
  productName,
  userId = null,
  reviewerName,
  reviewerEmail = '',
  rating,
  title = '',
  comment
}) {
  const cleanName = String(reviewerName || '').trim();
  const cleanEmail = String(reviewerEmail || '').trim().toLowerCase();
  const cleanTitle = String(title || '').trim();
  const cleanComment = String(comment || '').trim();
  const cleanRating = Math.min(5, Math.max(1, Math.round(Number(rating || 0))));

  if (!productId) {
    return { success: false, error: 'Product reference is missing.' };
  }
  if (!cleanName) {
    return { success: false, error: 'Please enter your name.' };
  }
  if (!Number.isFinite(cleanRating) || cleanRating < 1 || cleanRating > 5) {
    return { success: false, error: 'Please select a star rating between 1 and 5.' };
  }
  if (cleanComment.length < 5) {
    return { success: false, error: 'Please write a short review (at least 5 characters).' };
  }

  const nowIso = new Date().toISOString();
  const dbPayload = {
    product_id: String(productId),
    product_name: productName ? String(productName).trim() : null,
    user_id: userId || null,
    reviewer_name: cleanName,
    reviewer_email: cleanEmail || null,
    rating: cleanRating,
    title: cleanTitle || null,
    comment: cleanComment,
    status: 'pending'
  };

  let savedToDatabase = false;
  let tableMissing = false;
  let dbError = null;
  let createdReview = null;

  if (isSupabaseConfigured && supabase) {
    try {
      // Do not call .select() after insert so anon users (who cannot SELECT pending rows per RLS) succeed cleanly
      const { error } = await supabase
        .from('product_reviews')
        .insert([dbPayload]);

      if (!error) {
        savedToDatabase = true;
        createdReview = normalizeReview({
          ...dbPayload,
          id: `rev-${Date.now()}`,
          created_at: nowIso,
          updated_at: nowIso
        });
      } else {
        dbError = error.message;
        if (isMissingTableError(error)) {
          tableMissing = true;
        }
        console.warn('Notice submitting product review to Supabase:', error.message);
      }
    } catch (err) {
      dbError = err.message;
      console.warn('Exception submitting product review:', err);
    }
  }

  if (!savedToDatabase) {
    // Only persist locally if Supabase is not configured or table is missing
    if (!isSupabaseConfigured || !supabase || tableMissing) {
      createdReview = upsertLocalReview({
        ...dbPayload,
        id: `local-rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        created_at: nowIso,
        updated_at: nowIso
      });
      return {
        success: true,
        review: createdReview,
        savedToDatabase: false,
        tableMissing
      };
    }

    return {
      success: false,
      error: dbError || 'Could not submit your review right now. Please try again.'
    };
  }

  return {
    success: true,
    review: createdReview,
    savedToDatabase: true,
    tableMissing: false
  };
}

/**
 * Fetch all reviews (pending, approved, rejected) for the Admin Console.
 */
export async function getAllReviewsForAdmin() {
  let dbReviews = [];
  let tableMissing = false;
  let fetchedFromDb = false;
  let dbError = null;

  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('product_reviews')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && Array.isArray(data)) {
        dbReviews = data.map(normalizeReview).filter(Boolean);
        fetchedFromDb = true;
      } else if (error) {
        dbError = error.message;
        if (isMissingTableError(error)) {
          tableMissing = true;
        }
        console.warn('Notice fetching admin reviews:', error.message);
      }
    } catch (err) {
      dbError = err.message;
      console.warn('Exception fetching admin reviews:', err);
    }
  }

  const localReviews = getLocalReviews();

  if (!fetchedFromDb) {
    return {
      reviews: localReviews.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
      tableMissing,
      fromDatabase: false,
      error: dbError
    };
  }

  return {
    reviews: dbReviews,
    tableMissing: false,
    fromDatabase: true,
    error: null
  };
}

/**
 * Recalculate and sync a product's rating & reviews_count based on its approved reviews.
 */
export async function syncProductReviewSummary(productId) {
  if (!productId) return null;
  const { reviews: approved } = await getApprovedReviewsForProduct(productId);
  const summary = computeProductRatingSummary(productId, approved);

  try {
    await updateProduct(String(productId), {
      rating: summary.rating,
      reviewsCount: summary.reviewsCount
    });
  } catch (err) {
    console.warn('Could not sync product rating summary:', err);
  }

  return summary;
}

/**
 * Approve, reject, or move a review back to pending in the Admin Console.
 */
export async function moderateReview(review, nextStatus, { adminEmail = 'Admin' } = {}) {
  if (!review || !review.id) {
    return { success: false, error: 'Review not found.' };
  }
  if (!['pending', 'approved', 'rejected'].includes(nextStatus)) {
    return { success: false, error: 'Invalid moderation status.' };
  }

  const nowIso = new Date().toISOString();
  const isLocalOnly = String(review.id).startsWith('local-rev-');
  let updatedInDb = false;
  let dbError = null;

  if (!isLocalOnly && isSupabaseConfigured && supabase) {
    try {
      const { error } = await supabase
        .from('product_reviews')
        .update({
          status: nextStatus,
          reviewed_by: adminEmail,
          reviewed_at: nowIso,
          updated_at: nowIso
        })
        .eq('id', review.id);

      if (!error) {
        updatedInDb = true;
      } else {
        dbError = error.message;
        console.warn('Notice moderating review in Supabase:', error.message);
      }
    } catch (err) {
      dbError = err.message;
      console.warn('Exception moderating review:', err);
    }
  }

  if (isLocalOnly || !isSupabaseConfigured || !supabase) {
    upsertLocalReview({
      ...review,
      status: nextStatus,
      reviewedBy: adminEmail,
      reviewedAt: nowIso,
      updatedAt: nowIso
    });
  } else if (!updatedInDb) {
    return {
      success: false,
      error: dbError || 'Failed to update review status in database.'
    };
  }

  const summary = await syncProductReviewSummary(review.productId);

  return {
    success: true,
    status: nextStatus,
    updatedInDb,
    summary
  };
}

/**
 * Permanently delete a review from the Admin Console.
 */
export async function deleteReview(review) {
  if (!review || !review.id) {
    return { success: false, error: 'Review not found.' };
  }

  const isLocalOnly = String(review.id).startsWith('local-rev-');
  let deletedFromDb = false;
  let dbError = null;

  if (!isLocalOnly && isSupabaseConfigured && supabase) {
    try {
      const { error } = await supabase
        .from('product_reviews')
        .delete()
        .eq('id', review.id);

      if (!error) {
        deletedFromDb = true;
      } else {
        dbError = error.message;
        console.warn('Notice deleting review in Supabase:', error.message);
      }
    } catch (err) {
      dbError = err.message;
      console.warn('Exception deleting review:', err);
    }
  }

  if (isLocalOnly || !isSupabaseConfigured || !supabase) {
    removeLocalReview(review.id);
  } else if (!deletedFromDb) {
    return {
      success: false,
      error: dbError || 'Failed to delete review from database.'
    };
  }

  const summary = await syncProductReviewSummary(review.productId);

  return {
    success: true,
    deletedFromDb,
    summary
  };
}
