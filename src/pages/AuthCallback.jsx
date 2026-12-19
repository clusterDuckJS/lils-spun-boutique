import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, AlertCircle, Loader2, ArrowRight, Sparkles } from 'lucide-react';
import {
  supabase,
  isSupabaseConfigured,
  AUTH_REDIRECT_KEY,
  AUTH_PROVIDER_KEY,
  sanitizeRedirectPath
} from '../lib/supabase';
import { useToast } from '../context/ToastContext';
import Breadcrumbs from '../components/Breadcrumbs';

function consumePendingAuthState() {
  try {
    const redirect = sessionStorage.getItem(AUTH_REDIRECT_KEY);
    const provider = sessionStorage.getItem(AUTH_PROVIDER_KEY);
    sessionStorage.removeItem(AUTH_REDIRECT_KEY);
    sessionStorage.removeItem(AUTH_PROVIDER_KEY);
    return {
      redirectPath: sanitizeRedirectPath(redirect, '/account'),
      provider: provider || ''
    };
  } catch {
    return { redirectPath: '/account', provider: '' };
  }
}

function formatAuthError({ error, errorCode, errorDescription, isOAuth }) {
  if (error === 'access_denied') {
    return 'Google sign-in was cancelled. You can try again whenever you are ready.';
  }
  if (errorCode === 'otp_expired') {
    return 'This confirmation link has expired or has already been used. If you already confirmed your email, please sign in below.';
  }
  if (errorDescription) {
    return errorDescription.replace(/\+/g, ' ');
  }
  if (isOAuth) {
    return 'We could not complete your Google sign-in. Please try again.';
  }
  return 'We could not verify your email link. It may have expired or already been used.';
}

function getDestinationLabel(path) {
  if (path.startsWith('/admin')) return 'Go to Admin Console';
  if (path.startsWith('/checkout')) return 'Continue to Checkout';
  if (path === '/account') return 'Go to My Account';
  return 'Continue';
}

export default function AuthCallback() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { addToast } = useToast();
  const handledRef = useRef(false);

  const [status, setStatus] = useState('verifying'); // 'verifying' | 'success' | 'error'
  const [authType, setAuthType] = useState('signup'); // 'signup' | 'recovery' | 'oauth'
  const [redirectTarget, setRedirectTarget] = useState('/account');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (handledRef.current) return;
    handledRef.current = true;

    async function handleCallback() {
      const pending = consumePendingAuthState();
      const rawType = searchParams.get('type');
      const error = searchParams.get('error');
      const errorCode = searchParams.get('error_code');
      const errorDescription = searchParams.get('error_description');
      const accessToken = searchParams.get('access_token');
      const refreshToken = searchParams.get('refresh_token');
      const providerToken = searchParams.get('provider_token');
      const code = searchParams.get('code');
      const tokenHash = searchParams.get('token_hash');

      const inferredOAuth =
        !rawType &&
        (pending.provider === 'google' ||
          Boolean(providerToken) ||
          Boolean(accessToken) ||
          Boolean(code));

      if (inferredOAuth) {
        setAuthType('oauth');
      } else if (rawType) {
        setAuthType(rawType);
      }

      if (error || errorCode || errorDescription) {
        const isOAuthError = pending.provider === 'google' || !rawType;
        if (isOAuthError) {
          setAuthType('oauth');
        }
        setStatus('error');
        setErrorMessage(
          formatAuthError({
            error,
            errorCode,
            errorDescription,
            isOAuth: isOAuthError
          })
        );
        window.history.replaceState(null, '', '/#/auth/callback');
        return;
      }

      if (!isSupabaseConfigured || !supabase) {
        setStatus('error');
        setErrorMessage('Authentication service is not configured.');
        return;
      }

      const otpType = rawType || 'signup';

      try {
        let sessionResult = null;

        if (accessToken && refreshToken) {
          const { data, error: sessionErr } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken
          });
          if (sessionErr) throw sessionErr;
          sessionResult = data?.session;
        } else if (tokenHash && otpType) {
          const { data, error: otpErr } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: otpType
          });
          if (otpErr) throw otpErr;
          sessionResult = data?.session;
        } else if (code) {
          const { data, error: exchangeErr } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeErr) throw exchangeErr;
          sessionResult = data?.session;
        } else {
          const { data } = await supabase.auth.getSession();
          sessionResult = data?.session;
        }

        // Scrub tokens/codes from browser URL bar immediately after processing
        window.history.replaceState(null, '', '/#/auth/callback');

        if (!sessionResult) {
          setStatus('error');
          setErrorMessage(
            inferredOAuth
              ? 'Sign-in could not be completed. Please try again.'
              : 'Verification link is invalid or has expired. Please sign in or request a new confirmation email.'
          );
          return;
        }

        const isRecovery = rawType === 'recovery';
        const isGoogleSession =
          !rawType &&
          (pending.provider === 'google' ||
            Boolean(providerToken) ||
            sessionResult?.user?.app_metadata?.provider === 'google');

        const resolvedType = isRecovery ? 'recovery' : isGoogleSession ? 'oauth' : otpType;
        setAuthType(resolvedType);

        const destination = isRecovery ? '/account?tab=security' : pending.redirectPath;
        setRedirectTarget(destination);
        setStatus('success');

        addToast({
          title: isRecovery ? 'Identity Verified' : isGoogleSession ? 'Signed In' : 'Email Confirmed',
          message: isRecovery
            ? 'Please enter your new password in Security settings.'
            : isGoogleSession
              ? 'Welcome to Lils Spun Boutique!'
              : 'Welcome to Lils Spun Boutique! Your account is now active.',
          type: 'info'
        });
      } catch (err) {
        window.history.replaceState(null, '', '/#/auth/callback');
        setStatus('error');
        setErrorMessage(
          err?.message ||
            (inferredOAuth
              ? 'Unable to complete sign-in. Please try again.'
              : 'Unable to verify your email link. Please try signing in.')
        );
      }
    }

    handleCallback();
  }, [searchParams, addToast]);

  useEffect(() => {
    if (status !== 'success') return;
    const delay = authType === 'oauth' ? 700 : 1800;
    const redirectTimer = setTimeout(() => {
      navigate(redirectTarget, { replace: true });
    }, delay);
    return () => clearTimeout(redirectTimer);
  }, [status, authType, redirectTarget, navigate]);

  const isRecovery = authType === 'recovery';
  const isOAuth = authType === 'oauth';

  return (
    <div className="min-h-screen bg-brand-ivory pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-2">
        <Breadcrumbs
          items={[
            { label: 'Home', href: '/' },
            { label: isOAuth ? 'Sign In' : 'Account Verification' }
          ]}
        />
      </div>

      <div className="max-w-md mx-auto px-4 sm:px-6 mt-8">
        <div className="bg-white rounded-2xl border border-brand-border/80 shadow-soft p-6 sm:p-8 text-center">
          {status === 'verifying' && (
            <>
              <div className="w-16 h-16 rounded-full bg-brand-ivory text-brand-navy flex items-center justify-center mx-auto mb-4 border border-brand-border">
                <Loader2 className="w-8 h-8 animate-spin text-brand-rose" />
              </div>
              <h1 className="font-serif text-3xl text-brand-navy font-medium mb-2">
                {isOAuth ? 'Completing Sign In' : 'Confirming Your Email'}
              </h1>
              <p className="text-xs text-brand-muted leading-relaxed">
                {isOAuth
                  ? 'Please wait a moment while we connect your Lils Spun Boutique session...'
                  : 'Please wait a moment while we verify your Lils Spun Boutique account...'}
              </p>
            </>
          )}

          {status === 'success' && (
            <>
              <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4 border border-emerald-100">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-blush/20 text-brand-rose text-[11px] font-sans font-medium uppercase tracking-luxury mb-3">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Lils Spun Boutique</span>
              </div>
              <h1 className="font-serif text-3xl text-brand-navy font-medium mb-3">
                {isRecovery ? 'Identity Verified' : isOAuth ? 'Signed In' : 'Email Confirmed'}
              </h1>
              <p className="text-xs text-brand-muted leading-relaxed mb-6">
                {isRecovery
                  ? 'Your recovery link has been verified. Redirecting you to set a new password...'
                  : isOAuth
                    ? 'You are signed in with Google. Redirecting you to Lils Spun Boutique...'
                    : 'Thank you for verifying your email address. Your Lils Spun Boutique patron account is now active.'}
              </p>
              <div className="space-y-3">
                <Link
                  to={redirectTarget}
                  className="w-full py-3 px-4 bg-brand-navy text-brand-champagne hover:bg-brand-navy-light rounded-xl font-medium text-xs uppercase tracking-luxury transition-all inline-flex items-center justify-center gap-2"
                >
                  <span>{isRecovery ? 'Update Password' : getDestinationLabel(redirectTarget)}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                {!isRecovery && (
                  <Link
                    to="/"
                    className="w-full py-2.5 px-4 border border-brand-border text-brand-navy hover:bg-brand-ivory rounded-xl font-medium text-xs uppercase tracking-luxury transition-all inline-flex items-center justify-center"
                  >
                    Continue Shopping
                  </Link>
                )}
              </div>
            </>
          )}

          {status === 'error' && (
            <>
              <div className="w-16 h-16 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-4 border border-red-100">
                <AlertCircle className="w-8 h-8" />
              </div>
              <h1 className="font-serif text-3xl text-brand-navy font-medium mb-3">
                {isOAuth ? 'Sign-In Issue' : 'Verification Issue'}
              </h1>
              <p className="text-xs text-brand-muted leading-relaxed mb-6">
                {errorMessage}
              </p>
              <div className="space-y-3">
                <Link
                  to="/login"
                  className="w-full py-3 px-4 bg-brand-navy text-brand-champagne hover:bg-brand-navy-light rounded-xl font-medium text-xs uppercase tracking-luxury transition-all inline-flex items-center justify-center gap-2"
                >
                  <span>Sign In</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/signup"
                  className="w-full py-2.5 px-4 border border-brand-border text-brand-navy hover:bg-brand-ivory rounded-xl font-medium text-xs uppercase tracking-luxury transition-all inline-flex items-center justify-center"
                >
                  Create an Account
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
