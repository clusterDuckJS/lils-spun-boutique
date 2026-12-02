import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_OCCASIONS,
  getLocalCatalogOptions,
  getCatalogOptions,
  saveCatalogOptions,
  slugifyOption,
  formatCategorySlugFallback
} from '../services/catalogOptionsService';

const CatalogOptionsContext = createContext(null);

export function CatalogOptionsProvider({ children }) {
  const initial = getLocalCatalogOptions();
  const [categories, setCategories] = useState(initial.categories);
  const [occasions, setOccasions] = useState(initial.occasions);
  const [loading, setLoading] = useState(true);
  const [tableMissing, setTableMissing] = useState(false);

  const refreshCatalogOptions = useCallback(async () => {
    try {
      const data = await getCatalogOptions();
      setCategories(data.categories);
      setOccasions(data.occasions);
      setTableMissing(Boolean(data.tableMissing));
    } catch (err) {
      console.warn('Failed to refresh catalog options:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshCatalogOptions();
  }, [refreshCatalogOptions]);

  const categoryNamesMap = useMemo(() => {
    const map = {};
    categories.forEach((cat) => {
      map[cat.slug] = cat.name;
    });
    return map;
  }, [categories]);

  const getCategoryName = useCallback(
    (slug, fallbackName) => {
      if (!slug) return fallbackName || 'Boutique Collection';
      return categoryNamesMap[slug] || fallbackName || formatCategorySlugFallback(slug) || slug;
    },
    [categoryNamesMap]
  );

  const addCategory = useCallback(
    async (rawName) => {
      const cleanName = String(rawName || '').trim();
      const slug = slugifyOption(cleanName);
      if (!cleanName || !slug) {
        return { success: false, error: 'Please enter a valid category name.' };
      }

      const duplicate = categories.find(
        (c) => c.slug === slug || c.name.toLowerCase() === cleanName.toLowerCase()
      );
      if (duplicate) {
        return { success: false, error: `Category "${duplicate.name}" already exists.` };
      }

      const newCategory = { id: slug, name: cleanName, slug };
      const nextCategories = [...categories, newCategory];
      setCategories(nextCategories);

      const res = await saveCatalogOptions({ categories: nextCategories, occasions });
      setCategories(res.categories);
      setOccasions(res.occasions);
      setTableMissing(Boolean(res.tableMissing));

      return { ...res, category: newCategory };
    },
    [categories, occasions]
  );

  const deleteCategory = useCallback(
    async (slug) => {
      if (categories.length <= 1) {
        return { success: false, error: 'At least one category must remain in the catalog.' };
      }
      const nextCategories = categories.filter((c) => c.slug !== slug && c.id !== slug);
      if (nextCategories.length === categories.length) {
        return { success: false, error: 'Category not found.' };
      }

      setCategories(nextCategories);
      const res = await saveCatalogOptions({ categories: nextCategories, occasions });
      setCategories(res.categories);
      setOccasions(res.occasions);
      setTableMissing(Boolean(res.tableMissing));

      return res;
    },
    [categories, occasions]
  );

  const addOccasion = useCallback(
    async (rawName) => {
      const cleanName = String(rawName || '').trim();
      if (!cleanName) {
        return { success: false, error: 'Please enter an occasion name.' };
      }

      const duplicate = occasions.find((o) => o.toLowerCase() === cleanName.toLowerCase());
      if (duplicate) {
        return { success: false, error: `Occasion "${duplicate}" already exists.` };
      }

      const nextOccasions = [...occasions, cleanName];
      setOccasions(nextOccasions);

      const res = await saveCatalogOptions({ categories, occasions: nextOccasions });
      setCategories(res.categories);
      setOccasions(res.occasions);
      setTableMissing(Boolean(res.tableMissing));

      return { ...res, occasion: cleanName };
    },
    [categories, occasions]
  );

  const deleteOccasion = useCallback(
    async (occasionName) => {
      if (occasions.length <= 1) {
        return { success: false, error: 'At least one occasion option must remain.' };
      }
      const nextOccasions = occasions.filter((o) => o !== occasionName);
      if (nextOccasions.length === occasions.length) {
        return { success: false, error: 'Occasion not found.' };
      }

      setOccasions(nextOccasions);
      const res = await saveCatalogOptions({ categories, occasions: nextOccasions });
      setCategories(res.categories);
      setOccasions(res.occasions);
      setTableMissing(Boolean(res.tableMissing));

      return res;
    },
    [categories, occasions]
  );

  const resetCatalogOptions = useCallback(async () => {
    const res = await saveCatalogOptions({
      categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
      occasions: [...DEFAULT_OCCASIONS]
    });
    setCategories(res.categories);
    setOccasions(res.occasions);
    setTableMissing(Boolean(res.tableMissing));
    return res;
  }, []);

  return (
    <CatalogOptionsContext.Provider
      value={{
        categories,
        occasions,
        categoryNamesMap,
        loading,
        tableMissing,
        getCategoryName,
        refreshCatalogOptions,
        addCategory,
        deleteCategory,
        addOccasion,
        deleteOccasion,
        resetCatalogOptions
      }}
    >
      {children}
    </CatalogOptionsContext.Provider>
  );
}

export function useCatalogOptions() {
  const context = useContext(CatalogOptionsContext);
  if (!context) {
    throw new Error('useCatalogOptions must be used within a CatalogOptionsProvider');
  }
  return context;
}
