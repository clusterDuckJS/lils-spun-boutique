-- ==============================================================================
-- LILS SPUN BOUTIQUE - CATALOG OPTIONS (CATEGORIES & OCCASIONS) TABLE & RLS
-- ==============================================================================
-- Run this script once in your Supabase SQL Editor:
-- https://supabase.com/dashboard/project/_/sql
--
-- Stores admin-managed product categories and occasions so the Admin Console
-- can add and remove options dynamically across both Admin & Storefront.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.catalog_options (
    id TEXT PRIMARY KEY,
    categories JSONB NOT NULL DEFAULT '[]'::jsonb,
    occasions JSONB NOT NULL DEFAULT '[]'::jsonb,
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.catalog_options ENABLE ROW LEVEL SECURITY;

-- Everyone browsing the storefront can read active categories & occasions
DROP POLICY IF EXISTS "Public can view catalog options" ON public.catalog_options;
CREATE POLICY "Public can view catalog options" ON public.catalog_options
    FOR SELECT USING (true);

-- Only authorized boutique administrator emails can update catalog options
DROP POLICY IF EXISTS "Admin can manage catalog options" ON public.catalog_options;
CREATE POLICY "Admin can manage catalog options" ON public.catalog_options
    FOR ALL
    TO authenticated
    USING (lower(auth.jwt() ->> 'email') IN ('lilsspunboutique@gmail.com', 'sreeadarsh4@gmail.com'))
    WITH CHECK (lower(auth.jwt() ->> 'email') IN ('lilsspunboutique@gmail.com', 'sreeadarsh4@gmail.com'));

GRANT SELECT ON TABLE public.catalog_options TO anon, authenticated;
GRANT INSERT, UPDATE ON TABLE public.catalog_options TO authenticated;
GRANT ALL ON TABLE public.catalog_options TO service_role;

INSERT INTO public.catalog_options (id, categories, occasions)
VALUES (
    'default',
    '[
        {"id": "ready-made", "name": "Ready Made", "slug": "ready-made"},
        {"id": "churidar-materials", "name": "Churidar Materials", "slug": "churidar-materials"},
        {"id": "sarees", "name": "Sarees", "slug": "sarees"},
        {"id": "kids-wear", "name": "Kids Wear", "slug": "kids-wear"}
    ]'::jsonb,
    '["Festive Celebrations", "Wedding Guest", "Everyday Elegance", "Special Occasions"]'::jsonb
)
ON CONFLICT (id) DO NOTHING;
