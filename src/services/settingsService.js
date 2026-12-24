import { supabase, isSupabaseConfigured } from '../lib/supabase';

const LOCAL_SETTINGS_KEY = 'lils_spun_store_settings_v1';
const LOCAL_HERO_IMAGE_KEY = 'lils_spun_hero_image_v1';
const MAX_FALLBACK_DATA_URL_LENGTH = 2_500_000;

export const DEFAULT_SHIPPING_SETTINGS = {
  flatShippingRate: 100,
  freeShippingThreshold: 3000
};

export const DEFAULT_HERO_IMAGE_URL = '/images/products/rose-pink-kanjivaram-saree.jpg';
export const HERO_STORAGE_BUCKET = 'storefront-assets';
export const HERO_STORAGE_PREFIX = 'hero/';

export function sanitizeHeroImageUrl(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  // Allow safe relative public paths (reject protocol-relative '//' and backslashes)
  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//') || trimmed.includes('\\')) return null;
    return trimmed;
  }

  // Allow safe raster data URLs (reject SVG/HTML data URLs)
  if (trimmed.toLowerCase().startsWith('data:')) {
    if (/^data:image\/(webp|jpeg|jpg|png|avif|gif);base64,[a-z0-9+/=\s]+$/i.test(trimmed)) {
      return trimmed;
    }
    return null;
  }

  // Allow valid http(s) URLs only
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }

  return null;
}

export function getLocalHeroImage() {
  try {
    const raw = localStorage.getItem(LOCAL_HERO_IMAGE_KEY);
    if (!raw) return null;
    return sanitizeHeroImageUrl(raw);
  } catch {
    return null;
  }
}

function saveLocalHeroImage(url) {
  try {
    const clean = sanitizeHeroImageUrl(url);
    if (clean) {
      localStorage.setItem(LOCAL_HERO_IMAGE_KEY, clean);
    } else {
      localStorage.removeItem(LOCAL_HERO_IMAGE_KEY);
    }
  } catch (err) {
    console.warn('Could not cache hero image locally:', err);
  }
}

function isMissingColumnError(error, columnName) {
  if (!error) return false;
  const code = String(error.code || '');
  const msg = String(error.message || '').toLowerCase();
  const col = String(columnName || '').toLowerCase();
  if (code === '42703' || code === 'PGRST204') return true;
  if (col && msg.includes(col) && (msg.includes('does not exist') || msg.includes('could not find'))) {
    return true;
  }
  return false;
}

function extractManagedHeroStoragePath(url) {
  const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  if (!supabaseUrl || typeof url !== 'string') return null;

  const publicPrefix = `${supabaseUrl}/storage/v1/object/public/${HERO_STORAGE_BUCKET}/`;
  if (!url.startsWith(publicPrefix)) return null;

  const pathPart = url.slice(publicPrefix.length).split('?')[0].split('#')[0];
  let decoded;
  try {
    decoded = decodeURIComponent(pathPart);
  } catch {
    return null;
  }

  if (!decoded.startsWith(HERO_STORAGE_PREFIX) || decoded.includes('..')) {
    return null;
  }
  return decoded;
}

async function removeHeroImageFromStorage(storagePath) {
  if (!storagePath || !isSupabaseConfigured || !supabase) return;
  try {
    await supabase.storage.from(HERO_STORAGE_BUCKET).remove([storagePath]);
  } catch (err) {
    console.warn('Could not remove previous hero image from storage:', err);
  }
}

async function uploadHeroImageToStorage(blob) {
  if (!blob || !isSupabaseConfigured || !supabase) {
    return { url: null, storagePath: null, error: 'Supabase Storage is not configured.' };
  }

  const randomSuffix = Math.random().toString(36).slice(2, 8);
  const storagePath = `${HERO_STORAGE_PREFIX}hero-${Date.now()}-${randomSuffix}.webp`;

  try {
    const { error: uploadError } = await supabase.storage
      .from(HERO_STORAGE_BUCKET)
      .upload(storagePath, blob, {
        contentType: 'image/webp',
        cacheControl: '31536000',
        upsert: false
      });

    if (uploadError) {
      return { url: null, storagePath: null, error: uploadError.message };
    }

    const { data } = supabase.storage.from(HERO_STORAGE_BUCKET).getPublicUrl(storagePath);
    if (!data?.publicUrl) {
      await removeHeroImageFromStorage(storagePath);
      return { url: null, storagePath: null, error: 'Could not generate public URL for uploaded hero image.' };
    }

    return { url: data.publicUrl, storagePath, error: null };
  } catch (err) {
    return { url: null, storagePath: null, error: err.message };
  }
}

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
  const localShipping = getLocalSettings();
  const localHero = getLocalHeroImage();

  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('store_settings')
        .select('*')
        .eq('id', 'default')
        .maybeSingle();

      if (!error && data) {
        const normalized = normalizeSettings(data);
        saveLocalSettings(normalized);

        const hasHeroColumn = Object.prototype.hasOwnProperty.call(data, 'hero_image_url');
        let heroImageUrl = localHero;
        if (hasHeroColumn) {
          heroImageUrl = sanitizeHeroImageUrl(data.hero_image_url);
          saveLocalHeroImage(heroImageUrl);
        }

        return {
          ...normalized,
          heroImageUrl,
          heroColumnMissing: !hasHeroColumn
        };
      }
    } catch (err) {
      console.warn('Error fetching store settings from Supabase:', err);
    }
  }

  return {
    ...localShipping,
    heroImageUrl: localHero,
    heroColumnMissing: false
  };
}

export async function updateHeroImage({
  blob = null,
  dataUrl = null,
  externalUrl = null,
  resetToDefault = false,
  previousHeroUrl = null
} = {}) {
  const prevUrl = sanitizeHeroImageUrl(previousHeroUrl) ?? getLocalHeroImage();
  let finalUrl = null;
  let safeDataUrl = null;
  let uploadedStoragePath = null;
  let storageMode = 'default';

  if (!resetToDefault) {
    if (externalUrl !== null && externalUrl !== undefined && String(externalUrl).trim() !== '') {
      const cleaned = sanitizeHeroImageUrl(externalUrl);
      if (!cleaned || cleaned.toLowerCase().startsWith('data:')) {
        return {
          success: false,
          savedToDatabase: false,
          heroColumnMissing: false,
          error: 'Please enter a valid http://, https://, or relative / image URL.'
        };
      }
      finalUrl = cleaned;
      storageMode = 'external';
    } else if (blob || dataUrl) {
      safeDataUrl = dataUrl ? sanitizeHeroImageUrl(dataUrl) : null;
      if (!blob && !safeDataUrl) {
        return {
          success: false,
          savedToDatabase: false,
          heroColumnMissing: false,
          error: 'Invalid image file. Please select a JPG, PNG, WebP, AVIF, or GIF image.'
        };
      }

      if (blob && isSupabaseConfigured && supabase) {
        const uploadRes = await uploadHeroImageToStorage(blob);
        if (uploadRes.url) {
          finalUrl = uploadRes.url;
          uploadedStoragePath = uploadRes.storagePath;
          storageMode = 'storage';
        } else {
          console.warn('Supabase Storage upload unavailable, falling back to WebP data URL:', uploadRes.error);
        }
      }

      if (!finalUrl) {
        if (!safeDataUrl) {
          return {
            success: false,
            savedToDatabase: false,
            heroColumnMissing: false,
            error: 'Could not upload hero image. Please try another file.'
          };
        }
        if (safeDataUrl.length > MAX_FALLBACK_DATA_URL_LENGTH) {
          return {
            success: false,
            savedToDatabase: false,
            heroColumnMissing: false,
            error: 'Image is too large to store directly in the database. Run supabase_hero_image.sql to enable Storage uploads or choose a smaller image.'
          };
        }
        finalUrl = safeDataUrl;
        storageMode = 'database';
      }
    } else {
      return {
        success: false,
        savedToDatabase: false,
        heroColumnMissing: false,
        error: 'Please choose an image file or enter an image URL first.'
      };
    }
  }

  let savedToDatabase = false;
  let heroColumnMissing = false;
  let dbError = null;

  if (isSupabaseConfigured && supabase) {
    const updatedAt = new Date().toISOString();
    try {
      const { data: updatedRows, error: updateError } = await supabase
        .from('store_settings')
        .update({
          hero_image_url: finalUrl,
          updated_at: updatedAt
        })
        .eq('id', 'default')
        .select('id');

      if (!updateError && Array.isArray(updatedRows) && updatedRows.length > 0) {
        savedToDatabase = true;
      } else if (!updateError) {
        // Row 'default' does not exist yet; insert/upsert preserving existing local shipping rates
        const currentShipping = getLocalSettings();
        const { error: upsertError } = await supabase
          .from('store_settings')
          .upsert(
            {
              id: 'default',
              flat_shipping_rate: currentShipping.flatShippingRate,
              free_shipping_threshold: currentShipping.freeShippingThreshold,
              hero_image_url: finalUrl,
              updated_at: updatedAt
            },
            { onConflict: 'id' }
          );

        if (!upsertError) {
          savedToDatabase = true;
        } else {
          dbError = upsertError.message;
          heroColumnMissing = isMissingColumnError(upsertError, 'hero_image_url');
        }
      } else {
        dbError = updateError.message;
        heroColumnMissing = isMissingColumnError(updateError, 'hero_image_url');
      }
    } catch (err) {
      dbError = err.message;
    }

    if (!savedToDatabase) {
      // Remove any newly uploaded orphaned storage file since DB update did not succeed
      if (uploadedStoragePath) {
        await removeHeroImageFromStorage(uploadedStoragePath);
      }

      if (heroColumnMissing) {
        const localUrl = resetToDefault ? null : (safeDataUrl || finalUrl);
        if (localUrl && localUrl.toLowerCase().startsWith('data:') && localUrl.length > MAX_FALLBACK_DATA_URL_LENGTH) {
          return {
            success: false,
            savedToDatabase: false,
            heroColumnMissing: true,
            dbError,
            error: 'Run supabase_hero_image.sql in Supabase SQL Editor first to persist large hero images.'
          };
        }
        saveLocalHeroImage(localUrl);
        return {
          success: true,
          heroImageUrl: localUrl,
          savedToDatabase: false,
          heroColumnMissing: true,
          storageMode: 'local',
          dbError
        };
      }

      console.warn('Supabase store_settings hero_image_url update notice:', dbError);
      return {
        success: false,
        savedToDatabase: false,
        heroColumnMissing: false,
        dbError,
        error: dbError || 'Could not save hero image to Supabase.'
      };
    }

    // Best-effort cleanup of the previous managed hero image file in Storage
    if (prevUrl && prevUrl !== finalUrl) {
      const oldStoragePath = extractManagedHeroStoragePath(prevUrl);
      if (oldStoragePath && oldStoragePath !== uploadedStoragePath) {
        await removeHeroImageFromStorage(oldStoragePath);
      }
    }
  } else {
    storageMode = 'local';
  }

  saveLocalHeroImage(finalUrl);

  return {
    success: true,
    heroImageUrl: finalUrl,
    savedToDatabase,
    heroColumnMissing,
    storageMode,
    dbError
  };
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
