import { supabase, isSupabaseConfigured } from '../lib/supabase';

const LOCAL_SETTINGS_KEY = 'lils_spun_store_settings_v1';

export const DEFAULT_SHIPPING_SETTINGS = {
  flatShippingRate: 100,
  freeShippingThreshold: 3000
};

export function normalizeSettings(raw) {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SHIPPING_SETTINGS };
  }

  const rawRate = raw.flat_shipping_rate ?? raw.flatShippingRate;
  const rawThreshold = raw.free_shipping_threshold ?? raw.freeShippingThreshold;

  const parsedRate = Number(rawRate);
  const parsedThreshold = Number(rawThreshold);

  return {
    flatShippingRate:
      Number.isFinite(parsedRate) && parsedRate >= 0
        ? Math.round(parsedRate)
        : DEFAULT_SHIPPING_SETTINGS.flatShippingRate,
    freeShippingThreshold:
      Number.isFinite(parsedThreshold) && parsedThreshold >= 0
        ? Math.round(parsedThreshold)
        : DEFAULT_SHIPPING_SETTINGS.freeShippingThreshold
  };
}

export function getLocalSettings() {
  try {
    const raw = localStorage.getItem(LOCAL_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SHIPPING_SETTINGS };
    return normalizeSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_SHIPPING_SETTINGS };
  }
}

function saveLocalSettings(settings) {
  try {
    localStorage.setItem(LOCAL_SETTINGS_KEY, JSON.stringify(settings));
  } catch (err) {
    console.warn('Could not cache store settings locally:', err);
  }
}

export function calculateShippingFee(subtotal, settings = DEFAULT_SHIPPING_SETTINGS) {
  const amount = Number(subtotal || 0);
  if (amount <= 0) return 0;

  const normalized = normalizeSettings(settings);
  if (normalized.flatShippingRate === 0) return 0;
  if (amount >= normalized.freeShippingThreshold) return 0;
  return normalized.flatShippingRate;
}

export async function getStoreSettings() {
  const localFallback = getLocalSettings();

  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('store_settings')
        .select('flat_shipping_rate, free_shipping_threshold')
        .eq('id', 'default')
        .maybeSingle();

      if (!error && data) {
        const normalized = normalizeSettings(data);
        saveLocalSettings(normalized);
        return normalized;
      }
    } catch (err) {
      console.warn('Error fetching store settings from Supabase:', err);
    }
  }

  return localFallback;
}

export async function updateShippingSettings(updates) {
  const normalized = normalizeSettings(updates);
  saveLocalSettings(normalized);

  let savedToDatabase = false;
  let dbError = null;

  if (isSupabaseConfigured && supabase) {
    try {
      const { error } = await supabase
        .from('store_settings')
        .upsert(
          {
            id: 'default',
            flat_shipping_rate: normalized.flatShippingRate,
            free_shipping_threshold: normalized.freeShippingThreshold,
            updated_at: new Date().toISOString()
          },
          { onConflict: 'id' }
        );

      if (!error) {
        savedToDatabase = true;
      } else {
        dbError = error.message;
        console.warn('Supabase store_settings update notice:', error.message);
      }
    } catch (err) {
      dbError = err.message;
      console.warn('Supabase store_settings update exception:', err);
    }
  }

  return {
    success: true,
    settings: normalized,
    savedToDatabase,
    dbError
  };
}
