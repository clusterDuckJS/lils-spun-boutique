import { supabase, isSupabaseConfigured } from '../lib/supabase';

const LOCAL_OPTIONS_KEY = 'lils_spun_catalog_options_v1';

export const DEFAULT_CATEGORIES = [
  { id: 'ready-made', name: 'Ready Made', slug: 'ready-made' },
  { id: 'churidar-materials', name: 'Churidar Materials', slug: 'churidar-materials' },
  { id: 'sarees', name: 'Sarees', slug: 'sarees' },
  { id: 'kids-wear', name: 'Kids Wear', slug: 'kids-wear' }
];

export const DEFAULT_OCCASIONS = [
  'Festive Celebrations',
  'Wedding Guest',
  'Everyday Elegance',
  'Special Occasions'
];

export function slugifyOption(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export function formatCategorySlugFallback(slug) {
  return String(slug || '')
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function normalizeCategoryItem(item) {
  if (!item) return null;
  if (typeof item === 'string') {
    const cleanName = item.trim();
    const slug = slugifyOption(cleanName);
    if (!cleanName || !slug) return null;
    return { id: slug, name: cleanName, slug };
  }
  const cleanName = String(item.name || '').trim();
  const slug = slugifyOption(item.slug || item.id || cleanName);
  if (!cleanName || !slug) return null;
  return {
    id: slug,
    name: cleanName,
    slug
  };
}

export function normalizeCatalogOptions(raw) {
  if (!raw || typeof raw !== 'object') {
    return {
      categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
      occasions: [...DEFAULT_OCCASIONS]
    };
  }

  let categories = DEFAULT_CATEGORIES.map((c) => ({ ...c }));
  if (Array.isArray(raw.categories)) {
    const seenSlugs = new Set();
    const parsed = [];
    for (const item of raw.categories) {
      const norm = normalizeCategoryItem(item);
      if (norm && !seenSlugs.has(norm.slug)) {
        seenSlugs.add(norm.slug);
        parsed.push(norm);
      }
    }
    if (parsed.length > 0) {
      categories = parsed;
    }
  }

  let occasions = [...DEFAULT_OCCASIONS];
  if (Array.isArray(raw.occasions)) {
    const seenOcc = new Set();
    const parsedOcc = [];
    for (const occ of raw.occasions) {
      const clean = String(occ || '').trim();
      const lower = clean.toLowerCase();
      if (clean && !seenOcc.has(lower)) {
        seenOcc.add(lower);
        parsedOcc.push(clean);
      }
    }
    if (parsedOcc.length > 0) {
      occasions = parsedOcc;
    }
  }

  return { categories, occasions };
}

export function getLocalCatalogOptions() {
  try {
    const raw = localStorage.getItem(LOCAL_OPTIONS_KEY);
    if (!raw) {
      return {
        categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
        occasions: [...DEFAULT_OCCASIONS]
      };
    }
    return normalizeCatalogOptions(JSON.parse(raw));
  } catch {
    return {
      categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
      occasions: [...DEFAULT_OCCASIONS]
    };
  }
}

function saveLocalCatalogOptions(options) {
  try {
    localStorage.setItem(LOCAL_OPTIONS_KEY, JSON.stringify(options));
  } catch (err) {
    console.warn('Could not cache catalog options locally:', err);
  }
}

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

export async function getCatalogOptions() {
  const localFallback = getLocalCatalogOptions();

  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('catalog_options')
        .select('categories, occasions')
        .eq('id', 'default')
        .maybeSingle();

      if (!error && data) {
        const normalized = normalizeCatalogOptions(data);
        saveLocalCatalogOptions(normalized);
        return { ...normalized, tableMissing: false };
      }

      if (error && isMissingTableError(error)) {
        return { ...localFallback, tableMissing: true };
      }
    } catch (err) {
      console.warn('Error fetching catalog options from Supabase:', err);
    }
  }

  return { ...localFallback, tableMissing: false };
}

export async function saveCatalogOptions(nextOptions) {
  const normalized = normalizeCatalogOptions(nextOptions);
  saveLocalCatalogOptions(normalized);

  let savedToDatabase = false;
  let tableMissing = false;
  let dbError = null;

  if (isSupabaseConfigured && supabase) {
    try {
      const { error } = await supabase
        .from('catalog_options')
        .upsert(
          {
            id: 'default',
            categories: normalized.categories,
            occasions: normalized.occasions,
            updated_at: new Date().toISOString()
          },
          { onConflict: 'id' }
        );

      if (!error) {
        savedToDatabase = true;
      } else {
        dbError = error.message;
        if (isMissingTableError(error)) {
          tableMissing = true;
        }
        console.warn('Supabase catalog_options update notice:', error.message);
      }
    } catch (err) {
      dbError = err.message;
      console.warn('Supabase catalog_options update exception:', err);
    }
  }

  return {
    success: true,
    ...normalized,
    savedToDatabase,
    tableMissing,
    dbError
  };
}
