-- ==============================================================================
-- LILS SPUN BOUTIQUE - HERO IMAGE SETTING & STORAGE BUCKET
-- ==============================================================================
-- Run this script once in your Supabase SQL Editor:
-- https://supabase.com/dashboard/project/_/sql
--
-- Features:
-- 1. Adds hero_image_url to public.store_settings (nullable; NULL = default hero).
-- 2. Creates a public 'storefront-assets' Storage bucket for fast WebP delivery.
-- 3. Restricts uploads/updates/deletes to authorized boutique admin emails.
-- ==============================================================================

ALTER TABLE public.store_settings
    ADD COLUMN IF NOT EXISTS hero_image_url TEXT;

-- Create public storage bucket for storefront media (hero images, etc.)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'storefront-assets',
    'storefront-assets',
    true,
    10485760,
    ARRAY['image/webp', 'image/jpeg', 'image/png', 'image/avif']
)
ON CONFLICT (id) DO NOTHING;

-- Everyone browsing the storefront can view storefront assets
DROP POLICY IF EXISTS "Public can view storefront assets" ON storage.objects;
CREATE POLICY "Public can view storefront assets" ON storage.objects
    FOR SELECT
    USING (bucket_id = 'storefront-assets');

-- Only authorized boutique administrator emails can upload storefront assets
DROP POLICY IF EXISTS "Admin can upload storefront assets" ON storage.objects;
CREATE POLICY "Admin can upload storefront assets" ON storage.objects
    FOR INSERT
    TO authenticated
    WITH CHECK (
        bucket_id = 'storefront-assets'
        AND lower(auth.jwt() ->> 'email') IN ('lilsspunboutique@gmail.com', 'sreeadarsh4@gmail.com')
    );

-- Only authorized boutique administrator emails can update storefront assets
DROP POLICY IF EXISTS "Admin can update storefront assets" ON storage.objects;
CREATE POLICY "Admin can update storefront assets" ON storage.objects
    FOR UPDATE
    TO authenticated
    USING (
        bucket_id = 'storefront-assets'
        AND lower(auth.jwt() ->> 'email') IN ('lilsspunboutique@gmail.com', 'sreeadarsh4@gmail.com')
    )
    WITH CHECK (
        bucket_id = 'storefront-assets'
        AND lower(auth.jwt() ->> 'email') IN ('lilsspunboutique@gmail.com', 'sreeadarsh4@gmail.com')
    );

-- Only authorized boutique administrator emails can delete storefront assets
DROP POLICY IF EXISTS "Admin can delete storefront assets" ON storage.objects;
CREATE POLICY "Admin can delete storefront assets" ON storage.objects
    FOR DELETE
    TO authenticated
    USING (
        bucket_id = 'storefront-assets'
        AND lower(auth.jwt() ->> 'email') IN ('lilsspunboutique@gmail.com', 'sreeadarsh4@gmail.com')
    );
