import React, { useState, useEffect, useMemo } from 'react';
import { Sparkles, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useStoreSettings } from '../context/StoreSettingsContext';
import { formatINR } from '../data/products';

export default function AnnouncementBar() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const { flatShippingRate, freeShippingThreshold } = useStoreSettings();

  const announcements = useMemo(() => {
    const shippingAnnouncement =
      flatShippingRate === 0 || freeShippingThreshold === 0
        ? 'Complimentary Free Express Shipping on All Orders'
        : `Free Express Shipping on Orders Above ${formatINR(freeShippingThreshold)} • Flat ${formatINR(flatShippingRate)} Below ${formatINR(freeShippingThreshold)}`;

    return [
      { text: shippingAnnouncement, link: '/pages/shipping' },
      { text: 'Timeless Traditions, Beautifully Reimagined', link: '/collections/new-arrivals' },
      { text: 'Explore Ready Made, Churidar Materials, Sarees & Kids Wear', link: '/collections/ready-made' },
      { text: 'Artisanal Weaves & Bespoke Silhouettes', link: '/about' }
    ];
  }, [flatShippingRate, freeShippingThreshold]);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % announcements.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [announcements.length]);

  const current = announcements[currentIndex % announcements.length];

  return (
    <div className="bg-brand-navy text-brand-ivory text-xs py-2 px-4 border-b border-brand-navy-light/40 relative z-30">
      <div className="max-w-7xl mx-auto flex items-center justify-center text-center relative overflow-hidden h-5">
        <Link
          to={current.link}
          className="inline-flex items-center gap-2 hover:text-brand-champagne transition-all duration-500 transform tracking-wider"
        >
          <Sparkles className="w-3.5 h-3.5 text-brand-champagne shrink-0" />
          <span className="font-light">{current.text}</span>
          <ChevronRight className="w-3 h-3 text-brand-champagne/80 shrink-0" />
        </Link>
      </div>
    </div>
  );
}
