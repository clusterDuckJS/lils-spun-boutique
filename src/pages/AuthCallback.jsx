import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, AlertCircle, Loader2, ArrowRight, Sparkles } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { useToast } from '../context/ToastContext';
import Breadcrumbs from '../components/Breadcrumbs';

function formatAuthError(errorCode, errorDescription) {
  if (errorCode === 'otp_expired') {
    return 'This confirmation link has expired or has already been used. If you already confirmed your email, please sign in below.';
  }
  if (errorDescription) {
    return errorDescription.replace(/\+/g, ' ');
  }
  return 'We could not verify your email link. It may have expired or already been used.';
}

export default function AuthCallback() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { addToast } = useToast();
  const handledRef = useRef(false);

  const [status, setStatus] = useState('verifying'); // 'verifying' | 'success' | 'error'
  const [authType, setAuthType] = useState('signup');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (handledRef.current) return;
    handledRef.current = true;

    let redirectTimer;

    async function handleCallback() {
      const error = searchParams.get('error');
      const errorCode = searchParams.get('error_code');
      const errorDescription = searchParams.get('error_description');

      if (error || errorCode || errorDescription) {
        setStatus('error');
        setErrorMessage(formatAuthError(errorCode, errorDescription));
        window.history.replaceState(null, '', '/#/auth/callback');
        return;
      }

      if (!isSupabaseConfigured || !supabase) {
        setStatus('error');
        setErrorMessage('Authentication service is not configured.');
        return;
      }

      const accessToken = searchParams.get('access_token');
      const refreshToken = searchParams.get('refresh_token');
      const code = searchParams.get('code');
      const tokenHash = searchParams.get('token_hash');
      const type = searchParams.get('type') || 'signup';

      setAuthType(type);

      try {
        let sessionResult = null;

        if (accessToken && refreshToken) {
          const { data, error: sessionErr } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken
          });
          if (sessionErr) throw sessionErr;
          sessionResult = data?.session;
        } else if (tokenHash && type) {
          const { data, error: otpErr } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type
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
          setErrorMessage('Verification link is invalid or has expired. Please sign in or request a new confirmation email.');
          return;
        }

        setStatus('success');

        const isRecovery = type === 'recovery';
        addToast({
          title: isRecovery ? 'Identity Verified' : 'Email Confirmed',
          message: isRecovery
            ? 'Please enter your new password in Security settings.'
            : 'Welcome to Lils Spun Boutique! Your account is now active.',
          type: 'info'
        });

        const destination = isRecovery ? '/account?tab=security' : '/account';
        redirectTimer = setTimeout(() => {
          navigate(destination, { replace: true });
        }, 1800);
      } catch (err) {
        window.history.replaceState(null, '', '/#/auth/callback');
        setStatus('error');
        setErrorMessage(err?.message || 'Unable to verify your email link. Please try signing in.');
      }
    }

    handleCallback();

    return () => {
      if (redirectTimer) clearTimeout(redirectTimer);
    };
  }, [searchParams, navigate, addToast]);

  const isRecovery = authType === 'recovery';

  return (
    <div className="min-h-screen bg-brand-ivory pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-2">
        <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Account Verification' }]} />
      </div>

      <div className="max-w-md mx-auto px-4 sm:px-6 mt-8">
        <div className="bg-white rounded-2xl border border-brand-border/80 shadow-soft p-6 sm:p-8 text-center">
          {status === 'verifying' && (
            <>
              <div className="w-16 h-16 rounded-full bg-brand-ivory text-brand-navy flex items-center justify-center mx-auto mb-4 border border-brand-border">
                <Loader2 className="w-8 h-8 animate-spin text-brand-rose" />
              </div>
              <h1 className="font-serif text-3xl text-brand-navy font-medium mb-2">
                Confirming Your Email
              </h1>
              <p className="text-xs text-brand-muted leading-relaxed">
                Please wait a moment while we verify your Lils Spun Boutique account...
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
                {isRecovery ? 'Identity Verified' : 'Email Confirmed'}
              </h1>
              <p className="text-xs text-brand-muted leading-relaxed mb-6">
                {isRecovery
                  ? 'Your recovery link has been verified. Redirecting you to set a new password...'
                  : 'Thank you for verifying your email address. Your Lils Spun Boutique patron account is now active.'}
              </p>
              <div className="space-y-3">
                <Link
                  to={isRecovery ? '/account?tab=security' : '/account'}
                  className="w-full py-3 px-4 bg-brand-navy text-brand-champagne hover:bg-brand-navy-light rounded-xl font-medium text-xs uppercase tracking-luxury transition-all inline-flex items-center justify-center gap-2"
                >
                  <span>{isRecovery ? 'Update Password' : 'Go to My Account'}</span>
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
                Verification Issue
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
