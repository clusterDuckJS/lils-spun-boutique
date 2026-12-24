import React, { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Image as ImageIcon,
  Upload,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Database,
  ExternalLink,
  ArrowRight,
  X,
  Info,
  Sparkles,
  Link2
} from 'lucide-react';
import { useStoreSettings } from '../../context/StoreSettingsContext';
import { useToast } from '../../context/ToastContext';
import { convertImageToWebP } from '../../utils/imageUtils';
import { DEFAULT_HERO_IMAGE_URL, sanitizeHeroImageUrl } from '../../services/settingsService';
import { resolveAssetUrl } from '../../components/ImageWithFallback';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'];
const MAX_SOURCE_FILE_BYTES = 15 * 1024 * 1024; // 15 MB source limit before WebP compression

function verifyImageUrlLoads(url) {
  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };
    const timer = setTimeout(() => finish({ ok: false, width: 0, height: 0 }), 10000);
    img.onload = () => {
      finish({
        ok: true,
        width: img.naturalWidth,
        height: img.naturalHeight
      });
    };
    img.onerror = () => {
      finish({ ok: false, width: 0, height: 0 });
    };
    img.src = resolveAssetUrl(url);
  });
}

export default function HeroImageSettings() {
  const {
    heroImageUrl,
    resolvedHeroImageUrl,
    heroColumnMissing,
    updateHeroImage,
    resetHeroImage
  } = useStoreSettings();
  const { showToast } = useToast();

  const [pendingImage, setPendingImage] = useState(null);
  // pendingImage shape:
  // { source: 'file' | 'url', previewUrl, blob?, dataUrl?, externalUrl?, originalName?, originalSize?, webpSize?, savingsPercent?, width?, height? }
  const [urlInput, setUrlInput] = useState('');
  const [urlError, setUrlError] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isCheckingUrl, setIsCheckingUrl] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const fileInputRef = useRef(null);
  const urlInputRef = useRef(null);

  const isCustomActive = Boolean(heroImageUrl);
  const previewSrc = resolveAssetUrl(pendingImage ? pendingImage.previewUrl : resolvedHeroImageUrl);
  const liveSrc = resolveAssetUrl(resolvedHeroImageUrl);

  const clearFeedback = () => {
    setErrorMessage('');
    setStatusMessage('');
    setUrlError('');
  };

  const processFile = async (file) => {
    if (!file) return;
    clearFeedback();

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setErrorMessage('Please upload a JPG, PNG, WebP, AVIF, or GIF image file.');
      return;
    }

    if (file.size > MAX_SOURCE_FILE_BYTES) {
      setErrorMessage('File is too large. Please select an image under 15 MB.');
      return;
    }

    setIsProcessing(true);
    try {
      const webpResult = await convertImageToWebP(file, {
        quality: 0.84,
        maxWidth: 1400,
        maxHeight: 1800
      });

      setPendingImage({
        source: 'file',
        previewUrl: webpResult.dataUrl,
        blob: webpResult.blob,
        dataUrl: webpResult.dataUrl,
        originalName: file.name,
        originalSize: webpResult.originalSizeFormatted,
        webpSize: webpResult.webpSizeFormatted,
        savingsPercent: webpResult.savingsPercent,
        width: webpResult.width,
        height: webpResult.height
      });
      setUrlInput('');
    } catch (err) {
      console.error('Hero image WebP conversion failed:', err);
      setErrorMessage(`Could not process image: ${err.message}`);
    } finally {
      setIsProcessing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (file) {
      await processFile(file);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!e.currentTarget.contains(e.relatedTarget)) {
      setIsDragging(false);
    }
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      await processFile(file);
    }
  };

  const handleLoadUrlPreview = async () => {
    clearFeedback();
    const raw = urlInput.trim();
    if (!raw) {
      setUrlError('Please paste an image URL first.');
      urlInputRef.current?.focus();
      return;
    }

    const sanitized = sanitizeHeroImageUrl(raw);
    if (!sanitized || sanitized.toLowerCase().startsWith('data:')) {
      setUrlError('Please enter a valid http://, https://, or relative / image path.');
      urlInputRef.current?.focus();
      return;
    }

    setIsCheckingUrl(true);
    try {
      const check = await verifyImageUrlLoads(sanitized);
      if (!check.ok) {
        setUrlError('Could not load an image from this URL. Please check the link and try again.');
        urlInputRef.current?.focus();
        return;
      }

      setPendingImage({
        source: 'url',
        previewUrl: sanitized,
        externalUrl: sanitized,
        width: check.width,
        height: check.height
      });
    } finally {
      setIsCheckingUrl(false);
    }
  };

  const handleDiscardPending = () => {
    setPendingImage(null);
    setUrlInput('');
    clearFeedback();
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    clearFeedback();

    if (!pendingImage) {
      setErrorMessage('Please upload an image file or load an image URL before replacing the hero image.');
      return;
    }

    setIsSaving(true);
    try {
      const res = await updateHeroImage(
        pendingImage.source === 'url'
          ? { externalUrl: pendingImage.externalUrl }
          : { blob: pendingImage.blob, dataUrl: pendingImage.dataUrl }
      );

      if (!res.success) {
        const errText = res.error || res.dbError || 'Failed to replace hero image.';
        setErrorMessage(errText);
        showToast(errText, 'error');
        return;
      }

      setPendingImage(null);
      setUrlInput('');

      let msg;
      if (res.heroColumnMissing) {
        msg = 'Hero image preview updated in this browser. Run supabase_hero_image.sql in Supabase SQL Editor to publish it for all visitors.';
        showToast('Updated locally — run supabase_hero_image.sql to publish live.', 'info');
      } else if (res.savedToDatabase) {
        msg =
          res.storageMode === 'storage'
            ? 'Hero image replaced and uploaded to Supabase Storage! Your homepage now displays the new photograph.'
            : 'Hero image replaced and saved to Supabase! Your homepage now displays the new photograph.';
        showToast('Hero image updated live on homepage!', 'success');
      } else {
        msg = 'Hero image updated in this browser.';
        showToast(msg, 'success');
      }
      setStatusMessage(msg);
    } catch (err) {
      const errText = err.message || 'Could not replace hero image.';
      setErrorMessage(errText);
      showToast(errText, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleRestoreDefault = async () => {
    clearFeedback();
    setIsSaving(true);
    try {
      const res = await resetHeroImage();
      if (!res.success) {
        const errText = res.error || res.dbError || 'Could not restore default hero image.';
        setErrorMessage(errText);
        showToast(errText, 'error');
        return;
      }

      setPendingImage(null);
      setUrlInput('');

      const msg = res.heroColumnMissing
        ? 'Restored default hero image in this browser. Run supabase_hero_image.sql to sync across all devices.'
        : 'Restored the default boutique hero image.';
      setStatusMessage(msg);
      showToast(msg, 'info');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-150">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-brand-rose font-semibold mb-1">
            <ImageIcon className="w-4 h-4" aria-hidden="true" />
            <span>Storefront Homepage Visual</span>
          </div>
          <h1 id="hero-settings-heading" className="font-serif text-2xl sm:text-3xl text-brand-navy font-normal">
            Hero Image Settings
          </h1>
          <p className="text-xs sm:text-sm text-brand-muted font-light mt-0.5 max-w-2xl">
            Upload and replace the main editorial photograph displayed in the homepage hero section. Uploaded images are automatically resized and converted to optimized WebP.
          </p>
        </div>

        <Link
          to="/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-brand-border hover:border-brand-navy text-xs font-semibold text-brand-navy transition-colors shrink-0 self-start sm:self-auto"
        >
          <span>View Live Homepage</span>
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </div>

      {/* Missing DB column banner */}
      {heroColumnMissing && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-3 text-xs text-amber-900">
          <Database className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-semibold">Supabase &ldquo;hero_image_url&rdquo; column not found yet</p>
            <p className="mt-0.5 leading-relaxed">
              Run <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono text-[11px]">supabase_hero_image.sql</code> in your Supabase SQL Editor to add the column and create the <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono text-[11px]">storefront-assets</code> Storage bucket so hero image updates persist for all visitors across devices. Changes are currently cached in this browser.
            </p>
          </div>
        </div>
      )}

      {/* Two-column workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Upload & Replace Form */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-brand-border shadow-luxury p-6 sm:p-8">
          <form
            onSubmit={handleSave}
            aria-labelledby="hero-settings-heading"
            noValidate
            className="space-y-6"
          >
            {/* Status indicators */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-brand-border/60">
              <div className="flex items-center gap-2 text-xs text-brand-navy">
                <span className="font-semibold uppercase tracking-wider text-[11px]">Active Status:</span>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                    isCustomActive
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-brand-ivory text-brand-navy border-brand-border'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${isCustomActive ? 'bg-emerald-500' : 'bg-brand-rose'}`} />
                  <span>{isCustomActive ? 'Custom Hero Image' : 'Default Hero Image'}</span>
                </span>
              </div>
              {pendingImage && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                  <span>Unsaved replacement ready</span>
                </span>
              )}
            </div>

            {/* File Upload Dropzone */}
            <div className="space-y-2">
              <span className="block text-xs uppercase tracking-wider font-semibold text-brand-navy">
                Upload New Hero Photograph
              </span>

              <label
                htmlFor="hero-image-file"
                onDragOver={handleDragOver}
                onDragEnter={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`relative flex flex-col items-center justify-center gap-3 p-8 sm:p-10 rounded-2xl border-2 border-dashed text-center transition-all focus-within:ring-2 focus-within:ring-brand-rose focus-within:ring-offset-2 ${
                  isProcessing || isSaving
                    ? 'opacity-70 cursor-wait border-brand-border bg-brand-ivory/40'
                    : isDragging
                      ? 'cursor-pointer border-brand-rose bg-brand-rose/10 scale-[1.01]'
                      : 'cursor-pointer border-brand-border hover:border-brand-rose/70 bg-brand-ivory/40 hover:bg-brand-rose/5'
                }`}
              >
                <input
                  ref={fileInputRef}
                  id="hero-image-file"
                  name="heroImage"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                  onChange={handleFileChange}
                  disabled={isProcessing || isSaving}
                  className="sr-only"
                />

                <div className="w-14 h-14 rounded-2xl bg-white border border-brand-border shadow-2xs flex items-center justify-center text-brand-navy">
                  {isProcessing ? (
                    <Loader2 className="w-6 h-6 animate-spin text-brand-rose" aria-hidden="true" />
                  ) : (
                    <Upload className="w-6 h-6 text-brand-rose" aria-hidden="true" />
                  )}
                </div>

                <div className="space-y-1">
                  <p className="text-sm font-semibold text-brand-navy">
                    {isProcessing
                      ? 'Optimizing image to WebP...'
                      : 'Choose a photo or drag and drop it here'}
                  </p>
                  <p className="text-xs text-brand-muted font-light">
                    JPG, PNG, WebP, AVIF, or GIF (up to 15 MB) • Automatically optimized to WebP
                  </p>
                </div>
              </label>
            </div>

            {/* Optimization Details for staged file */}
            {pendingImage && pendingImage.source === 'file' && (
              <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-900 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <p className="font-semibold truncate">{pendingImage.originalName}</p>
                  <p className="text-[11px] text-emerald-800/90">
                    {pendingImage.width} × {pendingImage.height} px • {pendingImage.originalSize} → {pendingImage.webpSize} WebP
                    {pendingImage.savingsPercent > 0 ? ` (${pendingImage.savingsPercent}% smaller)` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDiscardPending}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-emerald-200 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors shrink-0"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Remove</span>
                </button>
              </div>
            )}

            {/* Divider */}
            <div className="relative flex items-center py-1" aria-hidden="true">
              <div className="flex-grow border-t border-brand-border/70" />
              <span className="shrink-0 mx-3 text-[10px] uppercase tracking-widest text-brand-muted font-semibold">
                Or
              </span>
              <div className="flex-grow border-t border-brand-border/70" />
            </div>

            {/* External URL Option */}
            <div className="space-y-1.5">
              <label
                htmlFor="hero-image-url"
                className="block text-xs uppercase tracking-wider font-semibold text-brand-navy"
              >
                Use an External Image URL
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Link2 className="w-4 h-4 text-brand-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                  <input
                    ref={urlInputRef}
                    id="hero-image-url"
                    name="heroImageUrl"
                    type="url"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    enterKeyHint="done"
                    value={urlInput}
                    aria-invalid={Boolean(urlError)}
                    aria-describedby={urlError ? 'hero-url-error hero-url-help' : 'hero-url-help'}
                    onChange={(e) => {
                      setUrlInput(e.target.value);
                      if (urlError) setUrlError('');
                      if (statusMessage) setStatusMessage('');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                        e.preventDefault();
                        handleLoadUrlPreview();
                      }
                    }}
                    placeholder="https://example.com/campaign-hero.webp"
                    className={`w-full pl-10 pr-4 py-3 min-h-[48px] bg-brand-ivory/40 border rounded-xl text-sm text-brand-navy placeholder-brand-muted/60 focus:outline-none focus:ring-1 transition-all ${
                      urlError
                        ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
                        : 'border-brand-border focus:border-brand-rose focus:ring-brand-rose'
                    }`}
                  />
                </div>
                <button
                  type="button"
                  onClick={handleLoadUrlPreview}
                  disabled={isCheckingUrl || isSaving}
                  className="px-5 py-3 min-h-[48px] bg-white hover:bg-brand-ivory border border-brand-border hover:border-brand-navy text-xs font-semibold uppercase tracking-wider text-brand-navy rounded-xl transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-1.5 shrink-0"
                >
                  {isCheckingUrl ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      <span>Checking...</span>
                    </>
                  ) : (
                    <span>Load Preview</span>
                  )}
                </button>
              </div>
              <p id="hero-url-help" className="text-[11px] text-brand-muted font-light">
                Paste a direct HTTPS link to a portrait photograph if you host images on an external CDN.
              </p>
              {urlError && (
                <p id="hero-url-error" role="alert" className="text-xs text-red-600 font-medium">
                  {urlError}
                </p>
              )}
            </div>

            {/* Error Alert */}
            {errorMessage && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Status Notice */}
            {statusMessage && (
              <div
                role="status"
                aria-live="polite"
                className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2.5"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{statusMessage}</span>
              </div>
            )}

            {/* Form Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-brand-border/60">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleRestoreDefault}
                  disabled={!isCustomActive || isSaving || isProcessing}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] bg-brand-ivory hover:bg-brand-border/60 border border-brand-border text-xs font-semibold text-brand-navy rounded-xl transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Restore Default</span>
                </button>

                {pendingImage && (
                  <button
                    type="button"
                    onClick={handleDiscardPending}
                    disabled={isSaving}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] bg-white hover:bg-brand-ivory border border-brand-border text-xs font-semibold text-brand-muted hover:text-brand-navy rounded-xl transition-colors disabled:opacity-50"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Discard</span>
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={!pendingImage || isSaving || isProcessing || isCheckingUrl}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 min-h-[44px] bg-brand-navy hover:bg-brand-navy-light text-brand-champagne rounded-xl text-xs uppercase tracking-luxury font-semibold shadow-md transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Replacing Image...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4" aria-hidden="true" />
                    <span>Replace Hero Image</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Right: Live Homepage Framing Preview */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-3xl border border-brand-border shadow-luxury p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs uppercase tracking-wider font-semibold text-brand-navy">
                {pendingImage ? 'Replacement Preview' : 'Current Hero Image'}
              </h2>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${
                  pendingImage
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-brand-ivory text-brand-navy border-brand-border'
                }`}
              >
                {pendingImage ? 'Unsaved Preview' : isCustomActive ? 'Live • Custom' : 'Live • Default'}
              </span>
            </div>

            {/* Mirrors HeroSection.jsx 3:4 portrait frame */}
            <div className="relative rounded-2xl overflow-hidden shadow-elevated border-4 border-white aspect-[3/4] bg-brand-ivory-muted">
              <img
                src={previewSrc}
                alt={pendingImage ? 'Preview of replacement hero image' : 'Current homepage hero image'}
                onError={(e) => {
                  const fallback = resolveAssetUrl(DEFAULT_HERO_IMAGE_URL);
                  if (e.currentTarget.src !== fallback) {
                    e.currentTarget.src = fallback;
                  }
                }}
                className="w-full h-full object-cover object-top"
              />
              <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-brand-navy/60 to-transparent pointer-events-none" />
              <div
                aria-hidden="true"
                className="absolute bottom-3.5 left-4 right-4 text-white text-xs flex items-center justify-between lg:justify-end lg:gap-4 pointer-events-none"
              >
                <span className="font-serif italic tracking-wide text-sm text-brand-champagne">
                  Festive Silk Saree Edit
                </span>
                <span className="text-[11px] underline underline-offset-4 whitespace-nowrap">
                  View Sarees
                </span>
              </div>
            </div>

            {/* Side-by-side comparison when replacement is staged */}
            {pendingImage && (
              <div className="pt-3 border-t border-brand-border/60">
                <p className="text-[11px] uppercase tracking-wider font-semibold text-brand-muted mb-2">
                  Replacing Comparison
                </p>
                <div className="flex items-center gap-3">
                  <div className="flex-1 flex items-center gap-2 p-2 rounded-xl bg-brand-ivory/60 border border-brand-border min-w-0">
                    <img
                      src={liveSrc}
                      alt="Current live hero thumbnail"
                      className="w-10 h-12 rounded-lg object-cover object-top shrink-0 border border-white shadow-2xs"
                    />
                    <div className="min-w-0">
                      <span className="text-[10px] uppercase tracking-wider text-brand-muted block">Current</span>
                      <span className="text-[11px] font-medium text-brand-navy truncate block">
                        {isCustomActive ? 'Custom' : 'Default'}
                      </span>
                    </div>
                  </div>

                  <ArrowRight className="w-4 h-4 text-brand-rose shrink-0" aria-hidden="true" />

                  <div className="flex-1 flex items-center gap-2 p-2 rounded-xl bg-amber-50/70 border border-amber-200 min-w-0">
                    <img
                      src={previewSrc}
                      alt="Pending replacement hero thumbnail"
                      className="w-10 h-12 rounded-lg object-cover object-top shrink-0 border border-white shadow-2xs"
                    />
                    <div className="min-w-0">
                      <span className="text-[10px] uppercase tracking-wider text-amber-700 block">New</span>
                      <span className="text-[11px] font-medium text-brand-navy truncate block">
                        {pendingImage.source === 'file' ? 'WebP Upload' : 'URL'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Framing tip */}
            <div className="p-3.5 rounded-2xl bg-brand-ivory/70 border border-brand-border flex items-start gap-2.5 text-[11px] text-brand-muted leading-relaxed">
              <Info className="w-4 h-4 text-brand-rose shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <strong className="text-brand-navy font-semibold">Framing tip:</strong> A 3:4 portrait photo (e.g. 1200 × 1600 px) fits best. Subjects near the top and center stay visible across mobile and desktop screens.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
