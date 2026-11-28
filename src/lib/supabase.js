import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

/**
 * Normalizes root-level Supabase auth redirects (e.g. /#access_token=... or /?code=...)
 * into HashRouter's /#/auth/callback route before Supabase or React Router initializes.
 */
function normalizeAuthCallbackUrl() {
  if (typeof window === 'undefined') return;
  const rawHash = window.location.hash || '';
  const rawSearch = window.location.search || '';
  const isRootAuthHash = /^#(access_token|error|error_code|error_description|refresh_token|type)=/.test(rawHash);
  const hasRootAuthSearch =
    /[?&](code|token_hash|error|error_code)=/.test(rawSearch) && !rawHash.startsWith('#/auth/callback');

  if (isRootAuthHash || hasRootAuthSearch) {
    const hashPart = rawHash ? rawHash.replace(/^#/, '') : '';
    const searchPart = rawSearch ? rawSearch.replace(/^\?/, '') : '';
    const combined = [searchPart, hashPart].filter(Boolean).join('&');
    window.history.replaceState(null, '', '/#/auth/callback' + (combined ? '?' + combined : ''));
  }
}

normalizeAuthCallbackUrl();

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;
