import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  Heart,
  ShoppingBag,
  Star,
  Check,
  Truck,
  RotateCcw,
  ShieldCheck,
  Feather,
  Sparkles,
  ChevronRight,
  Share2,
  X
} from 'lucide-react';
import Breadcrumbs from '../components/Breadcrumbs';
import ImageWithFallback, { resolveAssetUrl } from '../components/ImageWithFallback';
import ProductGrid from '../components/ProductGrid';
import ProductReviewsSection from '../components/ProductReviewsSection';
import { formatINR } from '../data/products';
import { useProducts } from '../context/ProductContext';
import { useWishlist } from '../context/WishlistContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { useStoreSettings } from '../context/StoreSettingsContext';

export default function ProductDetails() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { getProductBySlug, getRelatedProducts } = useProducts();
  const { isInWishlist, toggleWishlist } = useWishlist();
  const { addToCart } = useCart();
  const { flatShippingRate, freeShippingThreshold } = useStoreSettings();
  const { addToast } = useToast();

  const product = getProductBySlug(slug);

  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColour, setSelectedColour] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [validationError, setValidationError] = useState('');
  const [activeTab, setActiveTab] = useState('details');
  const [isSizeGuideOpen, setIsSizeGuideOpen] = useState(false);
  const [liveReviewSummary, setLiveReviewSummary] = useState(null);

  useEffect(() => {
    if (!isSizeGuideOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') setIsSizeGuideOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isSizeGuideOpen]);

  // Scroll to top and reset state when slug changes
  useEffect(() => {
    window.scrollTo(0, 0);
    if (product) {
      setActiveImageIndex(0);
      setSelectedSize(product.sizes ? product.sizes[0] : 'Free Size');
      setSelectedColour(product.colours ? product.colours[0]?.name : 'Default');
      setQuantity(1);
      setValidationError('');
      setLiveReviewSummary(null);
    }
  }, [slug, product]);

  if (!product) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center">
        <h1 className="font-serif text-3xl text-brand-navy mb-4">Garment Not Found</h1>
        <p className="text-sm text-brand-muted mb-6">
          The requested garment might have been removed or updated in our collection.
        </p>
        <Link
          to="/collections/new-arrivals"
          className="inline-flex items-center gap-2 px-6 py-3 bg-brand-navy text-brand-ivory rounded-full text-xs uppercase tracking-widest font-semibold"
        >
          <span>Explore Collections</span>
          <ChevronRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  const isSaved = isInWishlist(product.id);
  const hasDiscount = product.originalPrice && product.originalPrice > product.price;
  const discountPercent = hasDiscount
    ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
    : 0;

  const relatedProducts = getRelatedProducts(product.id, 4);
  const displayRating = liveReviewSummary ? liveReviewSummary.rating : product.rating;
  const displayReviewsCount = liveReviewSummary ? liveReviewSummary.reviewsCount : product.reviewsCount;

  const scrollToReviews = () => {
    const el = document.getElementById('customer-reviews');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleAddToCart = () => {
    if (product.sizes && product.sizes.length > 0 && !selectedSize) {
      setValidationError('Please select a size before adding to your bag.');
      return;
    }
    addToCart(product, { size: selectedSize, colour: selectedColour }, quantity);
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: product.name,
        url: window.location.href
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(window.location.href);
      addToast({
        title: 'Link Copied',
        message: 'Product link copied to clipboard.',
        type: 'info'
      });
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
      {/* Breadcrumbs */}
      <Breadcrumbs
        items={[
          { label: 'Shop', href: '/shop' },
          { label: product.categoryName, href: `/collections/${product.category}` },
          { label: product.name }
        ]}
      />

      {/* Main Product Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 mt-4">
        
        {/* Gallery Column (7 cols on lg) */}
        <div className="lg:col-span-7 flex flex-col-reverse md:flex-row gap-4">
          {/* Thumbnails list (vertical on desktop, horizontal on mobile) */}
          {product.images && product.images.length > 1 && (
            <div className="flex md:flex-col gap-3 overflow-x-auto md:overflow-y-auto shrink-0 pb-2 md:pb-0 md:max-h-[600px]">
              {product.images.map((img, idx) => (
                <button
                  key={idx}
                  onClick={() => setActiveImageIndex(idx)}
                  className={`w-16 h-20 md:w-20 md:h-24 rounded-lg overflow-hidden border-2 transition-all shrink-0 ${
                    activeImageIndex === idx
                      ? 'border-brand-navy shadow-soft ring-2 ring-brand-navy/20'
                      : 'border-transparent opacity-75 hover:opacity-100'
                  }`}
                  aria-label={`Thumbnail ${idx + 1}`}
                >
                  <img src={resolveAssetUrl(img)} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}

          {/* Large Main Feature Image */}
          <div className="flex-1 relative rounded-2xl overflow-hidden bg-brand-ivory-muted shadow-card border border-brand-border/60 aspect-[3/4]">
            <ImageWithFallback
              src={product.images[activeImageIndex] || product.images[0]}
              alt={product.name}
              aspectRatio="aspect-[3/4]"
              className="w-full h-full object-cover"
            />

            {/* Badges on main image */}
            <div className="absolute top-4 left-4 z-10 flex flex-col gap-2">
              {product.newArrival && (
                <span className="bg-brand-navy/90 backdrop-blur-md text-brand-ivory text-xs uppercase tracking-widest font-semibold px-3 py-1 rounded shadow-soft">
                  New Arrival
                </span>
              )}
              {hasDiscount && (
                <span className="bg-brand-rose text-white text-xs uppercase tracking-widest font-bold px-3 py-1 rounded shadow-soft">
                  {discountPercent}% Off
                </span>
              )}
            </div>

            {/* Quick Share action */}
            <button
              onClick={handleShare}
              className="absolute top-4 right-4 z-10 p-2.5 rounded-full bg-white/80 hover:bg-white text-brand-navy backdrop-blur-md shadow-soft transition-all"
              aria-label="Share product"
            >
              <Share2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Product Details & Purchase Controls (5 cols on lg) */}
        <div className="lg:col-span-5 flex flex-col justify-between">
          <div className="space-y-6">
            
            {/* Header: Category & Rating */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <Link
                  to={`/collections/${product.category}`}
                  className="uppercase tracking-luxury text-brand-rose font-bold hover:underline"
                >
                  {product.categoryName}
                </Link>
                <button
                  type="button"
                  onClick={scrollToReviews}
                  className="flex items-center gap-1.5 bg-amber-50 hover:bg-amber-100/80 px-2.5 py-1 rounded-full border border-amber-200/60 transition-colors cursor-pointer"
                  title="View and write client reviews"
                >
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  {displayReviewsCount > 0 ? (
                    <>
                      <span className="text-xs font-semibold text-brand-navy">{displayRating}</span>
                      <span className="text-[11px] text-brand-muted">
                        ({displayReviewsCount} {displayReviewsCount === 1 ? 'review' : 'reviews'})
                      </span>
                    </>
                  ) : (
                    <span className="text-[11px] font-medium text-brand-navy">Be the first to review</span>
                  )}
                </button>
              </div>

              <h1 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-normal text-brand-navy leading-tight">
                {product.name}
              </h1>

              {/* Price Row */}
              <div className="flex items-baseline gap-3 pt-1">
                <span className="font-sans text-2xl sm:text-3xl font-semibold text-brand-navy">
                  {formatINR(product.price)}
                </span>
                {hasDiscount && (
                  <span className="font-sans text-base text-brand-muted line-through">
                    {formatINR(product.originalPrice)}
                  </span>
                )}
                <span className="text-xs text-brand-muted font-light">
                  (Inclusive of all taxes)
                </span>
              </div>
            </div>

            {/* Editorial Description */}
            <p className="text-xs sm:text-sm text-brand-text/85 leading-relaxed font-light">
              {product.description}
            </p>

            {/* Colour Selector */}
            {product.colours && product.colours.length > 0 && (
              <div className="space-y-2 pt-2">
                <span className="text-xs uppercase tracking-luxury text-brand-muted font-semibold block">
                  Colour Shade: <span className="text-brand-navy">{selectedColour}</span>
                </span>
                <div className="flex items-center gap-3">
                  {product.colours.map((col, idx) => (
                    <button
                      key={idx}
                      onClick={() => setSelectedColour(col.name)}
                      className={`group relative flex items-center gap-2 p-1.5 rounded-full border-2 transition-all ${
                        selectedColour === col.name
                          ? 'border-brand-navy ring-2 ring-brand-navy/20'
                          : 'border-brand-border hover:border-brand-muted'
                      }`}
                      title={col.name}
                    >
                      <span
                        className="w-6 h-6 rounded-full border border-black/10 shrink-0"
                        style={{ backgroundColor: col.hex }}
                      />
                      <span className="text-xs font-medium text-brand-navy pr-2 hidden sm:inline">
                        {col.name}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Size Selector */}
            {product.sizes && product.sizes.length > 0 && (
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-luxury text-brand-muted font-semibold">
                    Size: <span className="text-brand-navy">{selectedSize}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsSizeGuideOpen(true)}
                    className="text-xs text-brand-rose hover:underline font-medium"
                  >
                    Size Guide
                  </button>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  {product.sizes.map((s, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        setSelectedSize(s);
                        setValidationError('');
                      }}
                      className={`px-4 py-2 rounded-lg text-xs font-medium transition-all ${
                        selectedSize === s
                          ? 'bg-brand-navy text-brand-ivory shadow-soft font-semibold'
                          : 'bg-white border border-brand-border text-brand-navy hover:border-brand-navy'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Validation alert */}
            {validationError && (
              <p className="text-xs text-red-600 font-medium">
                {validationError}
              </p>
            )}

            {/* Quantity Controls & Bag Actions */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-4">
                <div className="flex items-center border border-brand-border rounded-xl bg-white overflow-hidden shadow-soft">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="px-3.5 py-2.5 text-brand-navy hover:bg-brand-ivory transition-colors text-sm font-medium"
                    aria-label="Decrease quantity"
                  >
                    -
                  </button>
                  <span className="px-3 py-2 text-xs font-semibold text-brand-navy min-w-[36px] text-center">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => q + 1)}
                    className="px-3.5 py-2.5 text-brand-navy hover:bg-brand-ivory transition-colors text-sm font-medium"
                    aria-label="Increase quantity"
                  >
                    +
                  </button>
                </div>

                {/* Primary Add to Bag Button */}
                <button
                  type="button"
                  onClick={handleAddToCart}
                  className="flex-1 py-3.5 px-6 bg-brand-navy hover:bg-brand-navy-light text-brand-ivory rounded-xl text-xs uppercase tracking-widest font-semibold flex items-center justify-center gap-2 shadow-card hover:shadow-elevated transition-all"
                >
                  <ShoppingBag className="w-4 h-4 text-brand-champagne" />
                  <span>Add to Bag</span>
                </button>

                {/* Wishlist Toggle Button */}
                <button
                  type="button"
                  onClick={() => toggleWishlist(product)}
                  aria-label={isSaved ? 'Remove from wishlist' : 'Save to wishlist'}
                  className={`p-3.5 rounded-xl border border-brand-border transition-all shadow-soft ${
                    isSaved
                      ? 'bg-brand-blush/40 text-brand-rose border-brand-rose/40'
                      : 'bg-white hover:bg-brand-blush/20 text-brand-navy'
                  }`}
                >
                  <Heart className={`w-5 h-5 ${isSaved ? 'fill-brand-rose text-brand-rose' : ''}`} />
                </button>
              </div>
            </div>

            {/* Trust highlights */}
            <div className="pt-4 border-t border-brand-border/60 grid grid-cols-2 gap-3 text-xs text-brand-text/80">
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-brand-champagne shrink-0" />
                <span>
                  {flatShippingRate === 0 || freeShippingThreshold === 0
                    ? 'Free Express Delivery on all orders'
                    : `Free Delivery on orders ≥ ${formatINR(freeShippingThreshold)}`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-brand-champagne shrink-0" />
                <span>7-Day Return & Exchange Window</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-brand-champagne shrink-0" />
                <span>100% Verified Handcrafting</span>
              </div>
              <div className="flex items-center gap-2">
                <Feather className="w-4 h-4 text-brand-champagne shrink-0" />
                <span>Bespoke Boutique Packaging</span>
              </div>
            </div>

          </div>

          {/* Accordion / Tabbed Details Sections */}
          <div className="mt-8 pt-6 border-t border-brand-border/60 space-y-4">
            <div className="flex border-b border-brand-border/60 gap-4 text-xs font-serif font-medium">
              <button
                onClick={() => setActiveTab('details')}
                className={`pb-2.5 transition-colors uppercase tracking-wider ${
                  activeTab === 'details'
                    ? 'border-b-2 border-brand-navy text-brand-navy font-semibold'
                    : 'text-brand-muted hover:text-brand-navy'
                }`}
              >
                Garment Details
              </button>
              <button
                onClick={() => setActiveTab('care')}
                className={`pb-2.5 transition-colors uppercase tracking-wider ${
                  activeTab === 'care'
                    ? 'border-b-2 border-brand-navy text-brand-navy font-semibold'
                    : 'text-brand-muted hover:text-brand-navy'
                }`}
              >
                Care & Fabric
              </button>
              <button
                onClick={() => setActiveTab('shipping')}
                className={`pb-2.5 transition-colors uppercase tracking-wider ${
                  activeTab === 'shipping'
                    ? 'border-b-2 border-brand-navy text-brand-navy font-semibold'
                    : 'text-brand-muted hover:text-brand-navy'
                }`}
              >
                Shipping & Returns
              </button>
            </div>

            {/* Tab: Garment Details */}
            {activeTab === 'details' && (
              <div className="text-xs text-brand-text/80 space-y-2 animate-in fade-in">
                <p>
                  <strong>Occasion:</strong> {product.occasion}
                </p>
                <p>
                  <strong>Fabric Composition:</strong> {product.fabric}
                </p>
                {product.details && (
                  <ul className="list-disc list-inside space-y-1 pt-1 text-brand-muted">
                    {product.details.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* Tab: Care & Fabric */}
            {activeTab === 'care' && (
              <div className="text-xs text-brand-text/80 space-y-2 animate-in fade-in">
                <p className="leading-relaxed">
                  <strong>Recommended Care:</strong> {product.care}
                </p>
                <p className="text-brand-muted text-[11px] leading-relaxed">
                  Due to the handcrafted nature of artisanal weaves, minor variations in slubs, motifs, or colour are characteristic of authentic craftsmanship rather than defects.
                </p>
              </div>
            )}

            {/* Tab: Shipping & Returns */}
            {activeTab === 'shipping' && (
              <div className="text-xs text-brand-text/80 space-y-2 animate-in fade-in">
                <p>
                  <strong>Shipping:</strong>{' '}
                  {flatShippingRate === 0 || freeShippingThreshold === 0
                    ? 'Complimentary express delivery on all orders.'
                    : `Complimentary express delivery on orders of ${formatINR(freeShippingThreshold)} and above (flat ${formatINR(flatShippingRate)} for orders below ${formatINR(freeShippingThreshold)}).`}
                </p>
                <p>
                  <strong>Dispatch:</strong> Orders are dispatched within 24 to 48 hours from our Kerala boutique studio.
                </p>
                <p>
                  <strong>Returns:</strong> Hassle-free 7-day exchange or store credit for unworn garments in original condition.
                </p>
              </div>
            )}
          </div>
        </div>

      </div>

      {/* SECTION: Client Reviews & Ratings */}
      <ProductReviewsSection
        product={product}
        onSummaryChange={setLiveReviewSummary}
      />

      {/* SECTION: Related Products */}
      {relatedProducts.length > 0 && (
        <section className="mt-20 pt-12 border-t border-brand-border/60">
          <div className="flex items-center justify-between mb-8">
            <div>
              <span className="text-xs uppercase tracking-luxury text-brand-rose font-medium block">
                Complementary Selections
              </span>
              <h2 className="font-serif text-2xl sm:text-3xl text-brand-navy font-normal">
                You May Also Admire
              </h2>
            </div>
            <Link
              to={`/collections/${product.category}`}
              className="text-xs uppercase tracking-widest text-brand-navy font-semibold hover:text-brand-rose transition-colors"
            >
              View More in {product.categoryName} &rarr;
            </Link>
          </div>

          <ProductGrid products={relatedProducts} columns={4} />
        </section>
      )}

      {/* Size Guide Modal */}
      {isSizeGuideOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-brand-navy/60 backdrop-blur-sm"
            onClick={() => setIsSizeGuideOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="size-guide-title"
            className="relative z-10 w-full max-w-lg bg-brand-ivory rounded-2xl border border-brand-border shadow-elevated p-6 sm:p-8 max-h-[88dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-brand-border/60">
              <h2 id="size-guide-title" className="font-serif text-xl sm:text-2xl text-brand-navy font-medium">
                Boutique Size Guide
              </h2>
              <button
                type="button"
                onClick={() => setIsSizeGuideOpen(false)}
                className="p-2 rounded-full hover:bg-white text-brand-navy transition-colors"
                aria-label="Close size guide"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs text-brand-text/85">
              <p className="text-brand-muted leading-relaxed">
                All stitched garments include a generous 2-inch inner seam allowance for effortless custom fitting. Measurements below are in inches.
              </p>

              <div className="overflow-x-auto bg-white rounded-xl border border-brand-border">
                <table className="w-full text-left border-collapse">
                  <caption className="sr-only">Standard Indian ethnic wear garment measurements in inches</caption>
                  <thead>
                    <tr className="border-b border-brand-border bg-brand-ivory-muted/60 text-brand-navy">
                      <th scope="col" className="py-2.5 px-3 font-semibold">Size</th>
                      <th scope="col" className="py-2.5 px-3 font-semibold">Bust (in)</th>
                      <th scope="col" className="py-2.5 px-3 font-semibold">Waist (in)</th>
                      <th scope="col" className="py-2.5 px-3 font-semibold">Hip (in)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-border/60">
                    <tr><td className="py-2 px-3 font-medium text-brand-navy">S (36)</td><td className="py-2 px-3">36</td><td className="py-2 px-3">30</td><td className="py-2 px-3">39</td></tr>
                    <tr><td className="py-2 px-3 font-medium text-brand-navy">M (38)</td><td className="py-2 px-3">38</td><td className="py-2 px-3">32</td><td className="py-2 px-3">41</td></tr>
                    <tr><td className="py-2 px-3 font-medium text-brand-navy">L (40)</td><td className="py-2 px-3">40</td><td className="py-2 px-3">34</td><td className="py-2 px-3">43</td></tr>
                    <tr><td className="py-2 px-3 font-medium text-brand-navy">XL (42)</td><td className="py-2 px-3">42</td><td className="py-2 px-3">36</td><td className="py-2 px-3">45</td></tr>
                    <tr><td className="py-2 px-3 font-medium text-brand-navy">XXL (44)</td><td className="py-2 px-3">44</td><td className="py-2 px-3">38</td><td className="py-2 px-3">47</td></tr>
                  </tbody>
                </table>
              </div>

              <p className="text-[11px] text-brand-muted leading-relaxed">
                <strong>Sarees:</strong> 5.5m drape + 0.8m unstitched blouse piece. <strong>Unstitched Suits:</strong> Top 2.5m, Bottom 2.0m, Dupatta 2.3m.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
