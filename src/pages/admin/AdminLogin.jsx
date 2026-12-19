import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { ShieldCheck, Lock, Mail, Eye, EyeOff, ArrowLeft } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useAuth } from '../../context/AuthContext';
import GoogleSignInButton from '../../components/GoogleSignInButton';

export default function AdminLogin() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAdmin, loginAdmin } = useAdminAuth();
  const { isAuthenticated, user, signInWithGoogle, signOut } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  const destination = location.state?.from?.pathname || '/admin';

  useEffect(() => {
    if (isAdmin) {
      navigate(destination, { replace: true });
    }
  }, [isAdmin, navigate, destination]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);

    try {
      const res = await loginAdmin({ email, password });
      if (res.success) {
        navigate(destination, { replace: true });
      } else {
        setError(res.error || 'Authentication failed. Please verify admin credentials.');
      }
    } catch (err) {
      setError(err.message || 'An unexpected login error occurred.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setIsGoogleLoading(true);
    const res = await signInWithGoogle(destination);
    if (!res.success) {
      setIsGoogleLoading(false);
      setError(res.error || 'Unable to sign in with Google. Please try again.');
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-brand-ivory relative">
      {/* Background Subtle Gradient Accents */}
      <div className="absolute inset-0 bg-[radial-gradient(#C5A880_1px,transparent_1px)] [background-size:24px_24px] opacity-15 pointer-events-none" />

      <div className="max-w-md w-full relative z-10">
        {/* Back to store navigation */}
        <div className="mb-6 flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-brand-muted hover:text-brand-rose transition-colors font-medium"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Boutique</span>
          </Link>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-rose uppercase tracking-wider bg-brand-rose/10 px-2.5 py-1 rounded-full border border-brand-rose/20">
            <ShieldCheck className="w-3.5 h-3.5" />
            Admin Portal
          </span>
        </div>

        {/* Login Card */}
        <div className="bg-white rounded-3xl shadow-luxury border border-brand-border/80 p-8 sm:p-10">
          <div className="text-center mb-8">
            <div className="flex justify-center mb-4">
              <div className="w-14 h-14 rounded-2xl bg-brand-navy flex items-center justify-center shadow-md">
                <ShieldCheck className="w-7 h-7 text-brand-champagne" />
              </div>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl text-brand-navy font-normal mb-1">
              Boutique Management
            </h1>
            <p className="text-xs text-brand-muted tracking-wide font-light">
              Sign in with your authorized administrator email to manage catalogue listings, orders, and shipping rates.
            </p>
          </div>

          {!error && isAuthenticated && !isAdmin && user?.email && (
            <div
              role="alert"
              className="mb-6 p-4 rounded-2xl bg-amber-50 border border-amber-200/80 text-xs text-amber-800 leading-relaxed space-y-2"
            >
              <p>
                Signed in as <strong className="font-semibold">{user.email}</strong>, which is not authorized for administrator access. Please sign in with an authorized administrator email.
              </p>
              <button
                type="button"
                onClick={signOut}
                className="text-[11px] font-semibold text-amber-900 underline underline-offset-2 hover:text-brand-navy cursor-pointer"
              >
                Sign out current account
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-200/80 text-xs text-red-700 leading-relaxed flex items-start gap-2.5"
            >
              <div className="w-1.5 h-1.5 rounded-full bg-red-500 mt-1.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="admin-email"
                className="block text-xs uppercase tracking-wider font-semibold text-brand-navy mb-1.5"
              >
                Admin Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-brand-muted absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  id="admin-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  spellCheck="false"
                  enterKeyHint="next"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter administrator email"
                  className="w-full pl-10 pr-4 py-3 bg-brand-ivory/40 border border-brand-border rounded-xl text-xs sm:text-sm text-brand-navy placeholder-brand-muted/60 focus:outline-none focus:border-brand-rose focus:ring-1 focus:ring-brand-rose transition-all"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="admin-password"
                  className="block text-xs uppercase tracking-wider font-semibold text-brand-navy"
                >
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-[11px] text-brand-rose hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-brand-muted absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  id="admin-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  enterKeyHint="done"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-10 py-3 bg-brand-ivory/40 border border-brand-border rounded-xl text-xs sm:text-sm text-brand-navy placeholder-brand-muted/60 focus:outline-none focus:border-brand-rose focus:ring-1 focus:ring-brand-rose transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-brand-muted hover:text-brand-navy"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting || isGoogleLoading}
              className="w-full py-3.5 px-6 bg-brand-navy hover:bg-brand-navy-light text-brand-champagne rounded-xl text-xs uppercase tracking-luxury font-semibold shadow-md transition-all hover:shadow-lg disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{isSubmitting ? 'Signing In...' : 'Enter Admin Console'}</span>
            </button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <div className="flex-1 h-px bg-brand-border/70" aria-hidden="true" />
            <span className="text-[11px] uppercase tracking-wider text-brand-muted">or</span>
            <div className="flex-1 h-px bg-brand-border/70" aria-hidden="true" />
          </div>

          <GoogleSignInButton
            onClick={handleGoogleLogin}
            isLoading={isGoogleLoading}
            disabled={isSubmitting}
            label="Sign in with Google"
            className="py-3"
          />
        </div>

        <p className="text-center text-[11px] text-brand-muted mt-6 font-light">
          Lils Spun Boutique • Restricted Store Management
        </p>
      </div>
    </div>
  );
}
