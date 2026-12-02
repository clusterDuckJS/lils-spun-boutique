import React, { useState } from 'react';
import { X, Plus, Trash2, Layers, Sparkles, Database, RotateCcw } from 'lucide-react';
import { useCatalogOptions } from '../../context/CatalogOptionsContext';
import { useProducts } from '../../context/ProductContext';
import { useToast } from '../../context/ToastContext';

export default function CatalogOptionsModal({ isOpen, onClose }) {
  const {
    categories,
    occasions,
    tableMissing,
    addCategory,
    deleteCategory,
    addOccasion,
    deleteOccasion,
    resetCatalogOptions
  } = useCatalogOptions();
  const { products } = useProducts();
  const { showToast } = useToast();

  const [newCategoryName, setNewCategoryName] = useState('');
  const [newOccasionName, setNewOccasionName] = useState('');
  const [busyKey, setBusyKey] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const getCategoryProductCount = (slug) =>
    products.filter((p) => p.category === slug).length;

  const getOccasionProductCount = (occ) =>
    products.filter((p) => (p.occasion || '').toLowerCase() === occ.toLowerCase()).length;

  const handleAddCategory = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!newCategoryName.trim()) {
      setErrorMsg('Please enter a category name.');
      return;
    }
    setBusyKey('add-cat');
    try {
      const res = await addCategory(newCategoryName);
      if (!res.success) {
        setErrorMsg(res.error);
        return;
      }
      setNewCategoryName('');
      showToast(`Category "${res.category.name}" added!`, 'success');
    } finally {
      setBusyKey('');
    }
  };

  const handleDeleteCategory = async (cat) => {
    setErrorMsg('');
    setBusyKey(`del-cat-${cat.slug}`);
    try {
      const res = await deleteCategory(cat.slug);
      if (!res.success) {
        setErrorMsg(res.error);
        return;
      }
      showToast(`Category "${cat.name}" removed.`, 'info');
    } finally {
      setBusyKey('');
    }
  };

  const handleAddOccasion = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!newOccasionName.trim()) {
      setErrorMsg('Please enter an occasion name.');
      return;
    }
    setBusyKey('add-occ');
    try {
      const res = await addOccasion(newOccasionName);
      if (!res.success) {
        setErrorMsg(res.error);
        return;
      }
      setNewOccasionName('');
      showToast(`Occasion "${res.occasion}" added!`, 'success');
    } finally {
      setBusyKey('');
    }
  };

  const handleDeleteOccasion = async (occ) => {
    setErrorMsg('');
    setBusyKey(`del-occ-${occ}`);
    try {
      const res = await deleteOccasion(occ);
      if (!res.success) {
        setErrorMsg(res.error);
        return;
      }
      showToast(`Occasion "${occ}" removed.`, 'info');
    } finally {
      setBusyKey('');
    }
  };

  const handleReset = async () => {
    setErrorMsg('');
    setBusyKey('reset');
    try {
      await resetCatalogOptions();
      showToast('Restored default boutique categories & occasions.', 'info');
    } finally {
      setBusyKey('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-brand-navy/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl max-w-3xl w-full shadow-luxury border border-brand-border overflow-hidden my-6 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-brand-ivory border-b border-brand-border flex items-center justify-between shrink-0">
          <div>
            <h2 className="font-serif text-xl text-brand-navy font-normal">
              Manage Categories &amp; Occasions
            </h2>
            <p className="text-[11px] text-brand-muted mt-0.5">
              Add or remove boutique categories and occasions across your product listings and storefront.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-brand-muted hover:text-brand-navy rounded-full hover:bg-brand-blush/30 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-6 space-y-6 flex-1">
          {tableMissing && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-3 text-xs text-amber-900">
              <Database className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Supabase &ldquo;catalog_options&rdquo; table not found yet</p>
                <p className="mt-0.5 leading-relaxed">
                  Run <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono text-[11px]">supabase_catalog_options.sql</code> in your Supabase SQL Editor so category and occasion changes persist across all devices. Changes are currently saved in this browser.
                </p>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Categories Panel */}
            <div className="bg-brand-ivory/40 rounded-2xl border border-brand-border p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs uppercase tracking-widest text-brand-rose font-semibold flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5" />
                  <span>Categories ({categories.length})</span>
                </h3>
              </div>

              <form onSubmit={handleAddCategory} className="flex gap-2">
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="e.g. Bridal Lehengas"
                  className="flex-1 px-3 py-2 bg-white border border-brand-border rounded-xl text-xs text-brand-navy focus:outline-none focus:border-brand-rose"
                />
                <button
                  type="submit"
                  disabled={busyKey === 'add-cat'}
                  className="inline-flex items-center gap-1 px-3.5 py-2 bg-brand-navy hover:bg-brand-navy-light disabled:opacity-50 text-brand-champagne rounded-xl text-xs font-semibold transition-colors shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </form>

              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {categories.map((cat) => {
                  const count = getCategoryProductCount(cat.slug);
                  return (
                    <div
                      key={cat.slug}
                      className="flex items-center justify-between gap-2 px-3 py-2 bg-white rounded-xl border border-brand-border text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-medium text-brand-navy block truncate">{cat.name}</span>
                        <span className="text-[10px] text-brand-muted">
                          /{cat.slug} • {count} {count === 1 ? 'listing' : 'listings'}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={categories.length <= 1 || busyKey === `del-cat-${cat.slug}`}
                        onClick={() => handleDeleteCategory(cat)}
                        className="p-1.5 rounded-lg text-brand-muted hover:text-red-600 hover:bg-red-50 disabled:opacity-30 disabled:pointer-events-none transition-colors shrink-0"
                        title={categories.length <= 1 ? 'At least 1 category required' : `Delete ${cat.name}`}
                        aria-label={`Delete category ${cat.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Occasions Panel */}
            <div className="bg-brand-ivory/40 rounded-2xl border border-brand-border p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs uppercase tracking-widest text-brand-rose font-semibold flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Occasions ({occasions.length})</span>
                </h3>
              </div>

              <form onSubmit={handleAddOccasion} className="flex gap-2">
                <input
                  type="text"
                  value={newOccasionName}
                  onChange={(e) => setNewOccasionName(e.target.value)}
                  placeholder="e.g. Haldi & Mehendi"
                  className="flex-1 px-3 py-2 bg-white border border-brand-border rounded-xl text-xs text-brand-navy focus:outline-none focus:border-brand-rose"
                />
                <button
                  type="submit"
                  disabled={busyKey === 'add-occ'}
                  className="inline-flex items-center gap-1 px-3.5 py-2 bg-brand-navy hover:bg-brand-navy-light disabled:opacity-50 text-brand-champagne rounded-xl text-xs font-semibold transition-colors shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </form>

              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {occasions.map((occ) => {
                  const count = getOccasionProductCount(occ);
                  return (
                    <div
                      key={occ}
                      className="flex items-center justify-between gap-2 px-3 py-2 bg-white rounded-xl border border-brand-border text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-medium text-brand-navy block truncate">{occ}</span>
                        <span className="text-[10px] text-brand-muted">
                          {count} {count === 1 ? 'listing' : 'listings'}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={occasions.length <= 1 || busyKey === `del-occ-${occ}`}
                        onClick={() => handleDeleteOccasion(occ)}
                        className="p-1.5 rounded-lg text-brand-muted hover:text-red-600 hover:bg-red-50 disabled:opacity-30 disabled:pointer-events-none transition-colors shrink-0"
                        title={occasions.length <= 1 ? 'At least 1 occasion required' : `Delete ${occ}`}
                        aria-label={`Delete occasion ${occ}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-brand-ivory border-t border-brand-border flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={handleReset}
            disabled={busyKey === 'reset'}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-brand-border bg-white hover:bg-brand-ivory text-xs font-medium text-brand-muted hover:text-brand-navy transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 bg-brand-navy hover:bg-brand-navy-light text-brand-champagne rounded-xl text-xs uppercase tracking-wider font-semibold transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
