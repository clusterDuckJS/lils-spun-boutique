-- ==============================================================================
-- LILS SPUN BOUTIQUE - PRODUCT REVIEWS & MODERATION TABLE & RLS
-- ==============================================================================
-- Run this script once in your Supabase SQL Editor:
-- https://supabase.com/dashboard/project/_/sql
--
-- Features:
-- 1. Creates public.product_reviews for client-submitted ratings and reviews.
-- 2. Enforces status workflow: 'pending' -> 'approved' | 'rejected'.
-- 3. Public storefront can only view 'approved' reviews.
-- 4. Public/clients can submit new reviews ONLY with status = 'pending'.
-- 5. Only authorized boutique administrator emails can approve, reject, or delete.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.product_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id TEXT NOT NULL,
    product_name TEXT,
    user_id UUID,
    reviewer_name TEXT NOT NULL,
    reviewer_email TEXT,
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    title TEXT,
    comment TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    reviewed_by TEXT,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_product_reviews_product_status
    ON public.product_reviews (product_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_product_reviews_status_created
    ON public.product_reviews (status, created_at DESC);

ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;

-- 1. Storefront visitors can only read approved reviews (admins can read all)
DROP POLICY IF EXISTS "Public can view approved reviews" ON public.product_reviews;
CREATE POLICY "Public can view approved reviews" ON public.product_reviews
    FOR SELECT
    USING (
        status = 'approved'
        OR lower(coalesce(auth.jwt() ->> 'email', '')) IN ('lilsspunboutique@gmail.com', 'sreeadarsh4@gmail.com')
    );

-- 2. Clients can submit new reviews, strictly forced to 'pending' moderation status
DROP POLICY IF EXISTS "Public can submit pending reviews" ON public.product_reviews;
CREATE POLICY "Public can submit pending reviews" ON public.product_reviews
    FOR INSERT
    WITH CHECK (
        status = 'pending'
        AND rating >= 1
        AND rating <= 5
        AND length(trim(reviewer_name)) > 0
        AND length(trim(comment)) >= 5
    );

-- 3. Authorized boutique admins can approve, reject, update, or delete reviews
DROP POLICY IF EXISTS "Admin can manage all reviews" ON public.product_reviews;
CREATE POLICY "Admin can manage all reviews" ON public.product_reviews
    FOR ALL
    TO authenticated
    USING (lower(auth.jwt() ->> 'email') IN ('lilsspunboutique@gmail.com', 'sreeadarsh4@gmail.com'))
    WITH CHECK (lower(auth.jwt() ->> 'email') IN ('lilsspunboutique@gmail.com', 'sreeadarsh4@gmail.com'));

GRANT SELECT, INSERT ON TABLE public.product_reviews TO anon, authenticated;
GRANT UPDATE, DELETE ON TABLE public.product_reviews TO authenticated;
GRANT ALL ON TABLE public.product_reviews TO service_role;
