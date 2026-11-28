import React, { useState, useEffect, useRef } from 'react';
import { Truck, IndianRupee, Save, RotateCcw, CheckCircle2, Sparkles, Info, Loader2 } from 'lucide-react';
import { useStoreSettings } from '../../context/StoreSettingsContext';
import { useToast } from '../../context/ToastContext';
import { formatINR } from '../../data/products';
import { DEFAULT_SHIPPING_SETTINGS } from '../../services/settingsService';

export default function ShippingSettings() {
  const {
    flatShippingRate,
    freeShippingThreshold,
    updateShippingSettings,
    resetShippingDefaults
  } = useStoreSettings();
  const { showToast } = useToast();

  const [rateInput, setRateInput] = useState(String(flatShippingRate));
  const [thresholdInput, setThresholdInput] = useState(String(freeShippingThreshold));
  const [errors, setErrors] = useState({ rate: '', threshold: '' });
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const rateInputRef = useRef(null);
  const thresholdInputRef = useRef(null);

  useEffect(() => {
    setRateInput(String(flatShippingRate));
    setThresholdInput(String(freeShippingThreshold));
  }, [flatShippingRate, freeShippingThreshold]);

  const validateField = (field, rawValue) => {
    const trimmed = String(rawValue ?? '').trim();
    if (!trimmed) {
      return 'Please enter an amount in ₹ (0 or more).';
    }
    if (!/^\d+$/.test(trimmed)) {
      return 'Please enter whole rupees only (digits 0–9).';
    }
    const numericValue = Number(trimmed);
    if (!Number.isFinite(numericValue) || numericValue < 0) {
      return 'Amount cannot be negative.';
    }
    if (field === 'rate' && numericValue > 10000) {
      return 'Flat shipping rate looks unusually high (max ₹10,000).';
    }
    return '';
  };

  const handleRateChange = (e) => {
    const val = e.target.value;
    setRateInput(val);
    if (errors.rate) {
      const nextErr = validateField('rate', val);
      if (!nextErr) setErrors((prev) => ({ ...prev, rate: '' }));
    }
    if (statusMessage) setStatusMessage('');
  };

  const handleThresholdChange = (e) => {
    const val = e.target.value;
    setThresholdInput(val);
    if (errors.threshold) {
      const nextErr = validateField('threshold', val);
      if (!nextErr) setErrors((prev) => ({ ...prev, threshold: '' }));
    }
    if (statusMessage) setStatusMessage('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatusMessage('');

    const rateErr = validateField('rate', rateInput);
    const thresholdErr = validateField('threshold', thresholdInput);

    if (rateErr || thresholdErr) {
      setErrors({ rate: rateErr, threshold: thresholdErr });
      if (rateErr) {
        rateInputRef.current?.focus();
      } else if (thresholdErr) {
        thresholdInputRef.current?.focus();
      }
      return;
    }

    setErrors({ rate: '', threshold: '' });
    setIsSaving(true);

    try {
      const nextRate = Number(rateInput.trim());
      const nextThreshold = Number(thresholdInput.trim());
      const res = await updateShippingSettings({
        flatShippingRate: nextRate,
        freeShippingThreshold: nextThreshold
      });

      if (res.success) {
        const msg = res.savedToDatabase
          ? `Shipping rates updated: Flat ${formatINR(nextRate)} below ${formatINR(nextThreshold)}.`
          : `Shipping rates updated for this browser (${formatINR(nextRate)} / ${formatINR(nextThreshold)}).`;
        setStatusMessage(msg);
        showToast(msg, 'success');
      }
    } catch (err) {
      showToast(`Could not update shipping rates: ${err.message}`, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetDefaults = async () => {
    setIsSaving(true);
    setErrors({ rate: '', threshold: '' });
    try {
      const res = await resetShippingDefaults();
      if (res.success) {
        const msg = `Restored default shipping rates (${formatINR(DEFAULT_SHIPPING_SETTINGS.flatShippingRate)} below ${formatINR(DEFAULT_SHIPPING_SETTINGS.freeShippingThreshold)}).`;
        setStatusMessage(msg);
        showToast(msg, 'info');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const previewRate = /^\d+$/.test(rateInput.trim()) ? Number(rateInput.trim()) : flatShippingRate;
  const previewThreshold = /^\d+$/.test(thresholdInput.trim()) ? Number(thresholdInput.trim()) : freeShippingThreshold;

  return (
    <div className="space-y-8 animate-in fade-in duration-150">
      {/* Header */}
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-brand-rose font-semibold mb-1">
          <Truck className="w-4 h-4" />
          <span>Delivery &amp; Storefront Charges</span>
        </div>
        <h1 id="shipping-settings-heading" className="font-serif text-2xl sm:text-3xl text-brand-navy font-normal">
          Shipping Rate Settings
        </h1>
        <p className="text-xs sm:text-sm text-brand-muted font-light mt-0.5">
          Set your flat domestic shipping fee and the minimum order value for complimentary shipping. Changes apply across the Cart, Checkout, Announcement Bar, and Shipping Policy.
        </p>
      </div>

      {/* Current Live Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-brand-border shadow-2xs">
          <div className="flex items-center justify-between text-brand-muted mb-2">
            <span className="text-xs uppercase tracking-wider font-semibold">Current Flat Shipping Rate</span>
            <IndianRupee className="w-4 h-4 text-brand-rose" />
          </div>
          <p className="font-serif text-3xl text-brand-navy">
            {flatShippingRate === 0 ? 'FREE' : formatINR(flatShippingRate)}
          </p>
          <p className="text-[11px] text-brand-muted mt-1 font-light">
            Applied to orders below {formatINR(freeShippingThreshold)}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-brand-border shadow-2xs">
          <div className="flex items-center justify-between text-brand-muted mb-2">
            <span className="text-xs uppercase tracking-wider font-semibold">Free Shipping Threshold</span>
            <Sparkles className="w-4 h-4 text-brand-champagne" />
          </div>
          <p className="font-serif text-3xl text-brand-navy">
            {freeShippingThreshold === 0 ? 'All Orders' : formatINR(freeShippingThreshold)}
          </p>
          <p className="text-[11px] text-emerald-700 mt-1 font-light">
            Orders at or above this subtotal receive complimentary shipping
          </p>
        </div>
      </div>

      {/* Edit Form Card */}
      <div className="bg-white rounded-3xl border border-brand-border shadow-luxury p-6 sm:p-8 max-w-2xl">
        <form
          onSubmit={handleSubmit}
          aria-labelledby="shipping-settings-heading"
          noValidate
          className="space-y-6"
        >
          {/* Flat Shipping Rate Field */}
          <div className="space-y-1.5">
            <label
              htmlFor="flat-shipping-rate"
              className="block text-xs uppercase tracking-wider font-semibold text-brand-navy"
            >
              Flat Shipping Rate (₹) <span aria-hidden="true" className="text-brand-rose">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-brand-muted" aria-hidden="true">
                ₹
              </span>
              <input
                ref={rateInputRef}
                id="flat-shipping-rate"
                name="flatShippingRate"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                enterKeyHint="next"
                required
                aria-required="true"
                aria-invalid={Boolean(errors.rate)}
                aria-describedby={errors.rate ? 'flat-rate-error flat-rate-help' : 'flat-rate-help'}
                value={rateInput}
                onChange={handleRateChange}
                onBlur={() => setErrors((prev) => ({ ...prev, rate: validateField('rate', rateInput) }))}
                placeholder="100"
                className={`w-full pl-8 pr-4 py-3 bg-brand-ivory/40 border rounded-xl text-sm text-brand-navy placeholder-brand-muted/60 focus:outline-none focus:ring-1 transition-all ${
                  errors.rate
                    ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
                    : 'border-brand-border focus:border-brand-rose focus:ring-brand-rose'
                }`}
              />
            </div>
            <p id="flat-rate-help" className="text-[11px] text-brand-muted font-light">
              Enter 0 to offer free shipping on every order regardless of order value.
            </p>
            {errors.rate && (
              <p id="flat-rate-error" role="alert" className="text-xs text-red-600 font-medium">
                {errors.rate}
              </p>
            )}
          </div>

          {/* Free Shipping Threshold Field */}
          <div className="space-y-1.5">
            <label
              htmlFor="free-shipping-threshold"
              className="block text-xs uppercase tracking-wider font-semibold text-brand-navy"
            >
              Free Shipping Minimum Order (₹) <span aria-hidden="true" className="text-brand-rose">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-brand-muted" aria-hidden="true">
                ₹
              </span>
              <input
                ref={thresholdInputRef}
                id="free-shipping-threshold"
                name="freeShippingThreshold"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                enterKeyHint="done"
                required
                aria-required="true"
                aria-invalid={Boolean(errors.threshold)}
                aria-describedby={errors.threshold ? 'threshold-error threshold-help' : 'threshold-help'}
                value={thresholdInput}
                onChange={handleThresholdChange}
                onBlur={() => setErrors((prev) => ({ ...prev, threshold: validateField('threshold', thresholdInput) }))}
                placeholder="3000"
                className={`w-full pl-8 pr-4 py-3 bg-brand-ivory/40 border rounded-xl text-sm text-brand-navy placeholder-brand-muted/60 focus:outline-none focus:ring-1 transition-all ${
                  errors.threshold
                    ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
                    : 'border-brand-border focus:border-brand-rose focus:ring-brand-rose'
                }`}
              />
            </div>
            <p id="threshold-help" className="text-[11px] text-brand-muted font-light">
              Orders at or above this subtotal qualify for free express delivery. Set to 0 to make all orders ship free.
            </p>
            {errors.threshold && (
              <p id="threshold-error" role="alert" className="text-xs text-red-600 font-medium">
                {errors.threshold}
              </p>
            )}
          </div>

          {/* Live Customer Preview */}
          <div className="p-4 rounded-2xl bg-brand-ivory/70 border border-brand-border flex items-start gap-3">
            <Info className="w-4 h-4 text-brand-rose shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-xs text-brand-navy space-y-1">
              <span className="font-semibold block">Storefront Preview</span>
              <p className="text-brand-muted leading-relaxed">
                {previewRate === 0 || previewThreshold === 0
                  ? 'All orders will receive complimentary free express shipping.'
                  : `Orders below ${formatINR(previewThreshold)} will be charged a flat ${formatINR(previewRate)} shipping fee. Orders of ${formatINR(previewThreshold)} and above ship FREE.`}
              </p>
            </div>
          </div>

          {statusMessage && (
            <div
              role="status"
              aria-live="polite"
              className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
              <span>{statusMessage}</span>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-brand-border/60">
            <button
              type="button"
              onClick={handleResetDefaults}
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-brand-ivory hover:bg-brand-border/60 border border-brand-border text-xs font-semibold text-brand-navy rounded-xl transition-colors disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset to ₹100 / ₹3,000</span>
            </button>

            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-brand-navy hover:bg-brand-navy-light text-brand-champagne rounded-xl text-xs uppercase tracking-luxury font-semibold shadow-md transition-all disabled:opacity-60 cursor-pointer"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Saving Rates...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" aria-hidden="true" />
                  <span>Save Shipping Rates</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
