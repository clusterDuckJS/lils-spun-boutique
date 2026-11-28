import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { X, ChevronDown, ChevronRight, Heart, ShoppingBag, Search, Sparkles, Phone, HelpCircle, User, Package, LogOut, ShieldCheck } from 'lucide-react';
import BrandLogo from './BrandLogo';
import { useWishlist } from '../context/WishlistContext';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useAdminAuth } from '../context/AdminAuthContext';

export default function MobileMenu({ isOpen, onClose, onOpenSearch }) {
  const { wishlistCount } = useWishlist();
  const { itemCount } = useCart();
  const { isAuthenticated, profile, signOut } = useAuth();
  const { isAdmin } = useAdminAuth();

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const menuSections = [
    {
      title: 'All Products',
      href: '/shop',
      badge: 'All'
    },
    {
      title: 'Ready Made',
      href: '/collections/ready-made'
    },
    {
      title: 'Churidar Materials',
      href: '/collections/churidar-materials'
    },
    {
      title: 'Sarees',
      href: '/collections/sarees'
    },
    {
      title: 'Kids Wear',
      href: '/collections/kids-wear'
    },
    {
      title: 'New Arrivals',
      href: '/collections/new-arrivals',
      badge: 'Fresh'
    }
  ];

  return (
    <div className="fixed inset-0 z-50 flex">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-brand-navy/60 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer Panel */}
      <div className="relative w-full max-w-xs sm:max-w-sm bg-brand-ivory h-full shadow-2xl flex flex-col z-10 overflow-hidden">
        {/* Top bar */}
        <div className="p-4 flex items-center justify-between border-b border-brand-border bg-white">
          <BrandLogo size="sm" />
          <button
            onClick={onClose}
            className="p-2 text-brand-muted hover:text-brand-navy rounded-full transition-colors"
            aria-label="Close mobile navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Search trigger in drawer */}
        <div className="p-4 bg-brand-ivory-light border-b border-brand-border">
          <button
            onClick={() => {
              onClose();
              onOpenSearch();
            }}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-full bg-white border border-brand-border text-brand-muted text-xs shadow-soft text-left"
          >
            <Search className="w-4 h-4 text-brand-rose" />
            <span>Search sarees, anarkalis, lehengas...</span>
          </button>
        </div>

        {/* Patron Account Card */}
        <div className="px-4 pt-3 pb-1">
          {isAuthenticated ? (
            <div className="p-3 bg-white rounded-xl border border-brand-border/80 shadow-soft">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-brand-navy text-brand-champagne flex items-center justify-center text-xs font-semibold">
                    {profile?.fullName ? profile.fullName.charAt(0).toUpperCase() : 'P'}
                  </div>
                  <div>
                    <p className="text-xs font-medium text-brand-navy truncate max-w-[130px]">{profile?.fullName || 'Boutique Patron'}</p>
                    <span className="text-[10px] text-brand-rose flex items-center gap-1">
                      <Sparkles className="w-2.5 h-2.5" /> Patron Member
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    to="/account"
                    onClick={onClose}
                    className="text-[11px] font-medium text-brand-navy hover:text-brand-rose underline underline-offset-2"
                  >
                    Portal
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      signOut();
                    }}
                    className="p-1 text-brand-muted hover:text-red-600 transition-colors"
                    title="Sign Out"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-3 bg-white rounded-xl border border-brand-border/80 shadow-soft flex items-center justify-between">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-brand-rose" />
                <span className="text-xs text-brand-navy font-medium">Boutique Patron</span>
              </div>
              <Link
                to="/login"
                onClick={onClose}
                className="px-3 py-1 bg-brand-navy text-brand-champagne text-[11px] font-medium rounded-lg hover:bg-brand-navy-light transition-colors"
              >
                Sign In
              </Link>
            </div>
          )}
        </div>

        {/* Navigation items list */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-1">
          {menuSections.map((sec, idx) => (
            <div key={idx} className="border-b border-brand-border/40 last:border-0 pb-1">
              <Link
                to={sec.href}
                onClick={onClose}
                className="flex items-center justify-between py-3 px-2 text-sm font-medium text-brand-navy hover:text-brand-rose transition-colors"
              >
                <span className="font-serif text-base">{sec.title}</span>
                <div className="flex items-center gap-1.5">
                  {sec.badge && (
                    <span className="text-[10px] px-2 py-0.5 bg-brand-blush/60 text-brand-rose-dark font-sans rounded-full uppercase tracking-wider">
                      {sec.badge}
                    </span>
                  )}
                  <ChevronRight className="w-4 h-4 text-brand-muted/60" />
                </div>
              </Link>
            </div>
          ))}

          {/* Editorial & Information Links */}
          <div className="pt-4 mt-2 space-y-2 text-xs">
            <span className="text-[10px] uppercase tracking-luxury text-brand-muted font-medium px-2 block">
              About The Boutique
            </span>
            <Link
              to="/about"
              onClick={onClose}
              className="flex items-center gap-2 py-2 px-2 text-brand-text/80 hover:text-brand-navy font-medium"
            >
              <Sparkles className="w-3.5 h-3.5 text-brand-champagne" /> Our Story & Craftsmanship
            </Link>
            <Link
              to="/contact"
              onClick={onClose}
              className="flex items-center gap-2 py-2 px-2 text-brand-text/80 hover:text-brand-navy"
            >
              <Phone className="w-3.5 h-3.5 text-brand-rose" /> Contact Boutique Stylists
            </Link>
            <Link
              to="/pages/faqs"
              onClick={onClose}
              className="flex items-center gap-2 py-2 px-2 text-brand-text/80 hover:text-brand-navy"
            >
              <HelpCircle className="w-3.5 h-3.5 text-brand-muted" /> FAQs & Ordering Help
            </Link>
            {isAdmin && (
              <Link
                to="/admin"
                onClick={onClose}
                className="flex items-center gap-2 py-2 px-2 text-brand-rose hover:text-brand-navy font-semibold bg-brand-rose/10 rounded-lg"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-brand-rose" /> Admin Management Portal
              </Link>
            )}
          </div>
        </div>

        {/* Bottom utility bar: Wishlist & Cart */}
        <div className="p-4 bg-white border-t border-brand-border grid grid-cols-2 gap-3 shrink-0">
          <Link
            to="/wishlist"
            onClick={onClose}
            className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border border-brand-border hover:bg-brand-blush/20 text-xs font-medium text-brand-navy transition-colors"
          >
            <Heart className="w-4 h-4 text-brand-rose" />
            <span>Wishlist ({wishlistCount})</span>
          </Link>
          <Link
            to="/cart"
            onClick={onClose}
            className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-brand-navy text-brand-ivory hover:bg-brand-navy-light text-xs font-medium transition-colors"
          >
            <ShoppingBag className="w-4 h-4 text-brand-champagne" />
            <span>Bag ({itemCount})</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
