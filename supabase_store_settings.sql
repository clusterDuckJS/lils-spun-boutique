-- ==============================================================================
-- LILS SPUN BOUTIQUE - STORE SETTINGS (SHIPPING RATES) TABLE & RLS
-- ==============================================================================
-- Run this script once in your Supabase SQL Editor before handing over to client.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.store_settings (
    id TEXT PRIMARY KEY,
    flat_shipping_rate NUMERIC NOT NULL DEFAULT 100,
    free_shipping_threshold NUMERIC NOT NULL DEFAULT 3000,
    hero_image_url TEXT,
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.store_settings
    ADD COLUMN IF NOT EXISTS hero_image_url TEXT;

ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;

-- Everyone browsing the storefront can read the current shipping rate
DROP POLICY IF EXISTS "Public can view store settings" ON public.store_settings;
CREATE POLICY "Public can view store settings" ON public.store_settings
    FOR SELECT USING (true);

-- Only authorized boutique administrator emails can update store settings
DROP POLICY IF EXISTS "Admin can manage store settings" ON public.store_settings;
CREATE POLICY "Admin can manage store settings" ON public.store_settings
    FOR ALL
    TO authenticated
    USING (lower(auth.jwt() ->> 'email') IN ('lilsspunboutique@gmail.com', 'sreeadarsh4@gmail.com'))
    WITH CHECK (lower(auth.jwt() ->> 'email') IN ('lilsspunboutique@gmail.com', 'sreeadarsh4@gmail.com'));

GRANT SELECT ON TABLE public.store_settings TO anon, authenticated;
GRANT INSERT, UPDATE ON TABLE public.store_settings TO authenticated;
GRANT ALL ON TABLE public.store_settings TO service_role;

INSERT INTO public.store_settings (id, flat_shipping_rate, free_shipping_threshold)
VALUES ('default', 100, 3000)
ON CONFLICT (id) DO NOTHING;
