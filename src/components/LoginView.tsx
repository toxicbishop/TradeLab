import React from 'react';
import { TrendingUp, LogIn } from 'lucide-react';
import { ConfirmationResult } from 'firebase/auth';
import { isFirebaseConfigured } from '../firebase';

interface LoginViewProps {
  authMethod: 'google' | 'phone';
  setAuthMethod: (method: 'google' | 'phone') => void;
  isSigningIn: boolean;
  authError: string | null;
  phoneNumber: string;
  setPhoneNumber: (phone: string) => void;
  verificationCode: string;
  setVerificationCode: (code: string) => void;
  confirmationResult: ConfirmationResult | null;
  setConfirmationResult: (result: ConfirmationResult | null) => void;
  onGoogleSignIn: () => void;
  onPhoneSignIn: (e: React.FormEvent) => void;
  onOTPVerify: (e: React.FormEvent) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  authMethod,
  setAuthMethod,
  isSigningIn,
  authError,
  phoneNumber,
  setPhoneNumber,
  verificationCode,
  setVerificationCode,
  confirmationResult,
  setConfirmationResult,
  onGoogleSignIn,
  onPhoneSignIn,
  onOTPVerify,
}) => {
  return (
    <div className="min-h-dvh w-full flex items-center justify-center bg-bg-main p-6">
      <div className="card-base p-8 max-w-md w-full">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-surface-raised border border-border rounded-lg flex items-center justify-center">
            <TrendingUp className="text-main w-4.5 h-4.5" strokeWidth={1.5} />
          </div>
          <div>
            <span className="font-mono text-xs text-muted inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-positive" />
              NSE · Paper desk
            </span>
          </div>
        </div>

        <h1 className="font-display text-3xl font-medium tracking-tight text-main">
          TradeLab
        </h1>
        <p className="text-secondary mt-2 mb-8 text-sm leading-relaxed">
          Practise Indian equity trading with ₹10,000 in virtual capital and review every order in your trade journal.
        </p>

        <div className="space-y-4">
          {!isFirebaseConfigured && (
            <div className="bg-surface-raised border border-border text-secondary text-xs py-2.5 px-3 rounded-lg text-left">
              Firebase credentials are not set in <span className="font-mono text-main">.env</span>. Add{' '}
              <span className="font-mono text-main">NEXT_PUBLIC_FIREBASE_*</span> keys to enable sign-in.
            </div>
          )}

          {authError && (
            <div className="bg-negative/10 border border-negative/25 text-negative text-xs py-2.5 px-3 rounded-lg">
              {authError}
            </div>
          )}

          {authMethod === 'google' ? (
            <button
              type="button"
              onClick={onGoogleSignIn}
              disabled={isSigningIn}
              className="btn-primary w-full"
            >
              {isSigningIn ? (
                <span className="w-4 h-4 border-2 border-current/30 border-t-current rounded-full animate-spin" />
              ) : (
                <LogIn className="w-4 h-4" strokeWidth={1.5} />
              )}
              <span>{isSigningIn ? 'Connecting' : 'Continue with Google'}</span>
            </button>
          ) : (
            <div className="space-y-4">
              {!confirmationResult ? (
                <form onSubmit={onPhoneSignIn} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-secondary mb-1.5">
                      Phone number
                    </label>
                    <input
                      type="tel"
                      placeholder="+91 99999 99999"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      className="w-full h-10 input-base px-3 text-sm font-mono tabular-nums focus:outline-none"
                      required
                    />
                  </div>
                  <button
                    id="sign-in-button"
                    type="submit"
                    disabled={isSigningIn}
                    className="btn-primary w-full"
                  >
                    {isSigningIn ? 'Sending code' : 'Send verification code'}
                  </button>
                </form>
              ) : (
                <form onSubmit={onOTPVerify} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-secondary mb-1.5">
                      Verification code
                    </label>
                    <input
                      type="text"
                      placeholder="6-digit code"
                      value={verificationCode}
                      onChange={(e) => setVerificationCode(e.target.value)}
                      className="w-full h-10 input-base px-3 text-sm font-mono tabular-nums text-center tracking-[0.25em] focus:outline-none"
                      maxLength={6}
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isSigningIn}
                    className="btn-primary w-full"
                  >
                    {isSigningIn ? 'Verifying' : 'Verify and continue'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmationResult(null)}
                    className="w-full text-center text-xs text-muted hover:text-main transition-colors duration-150"
                  >
                    Use a different phone number
                  </button>
                </form>
              )}
            </div>
          )}

          <div className="relative py-2">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-surface px-2 text-muted">or</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setAuthMethod(authMethod === 'google' ? 'phone' : 'google')}
            className="btn-secondary w-full"
          >
            <LogIn className="w-4 h-4 text-muted" strokeWidth={1.5} />
            <span>Sign in with {authMethod === 'google' ? 'phone' : 'Google'}</span>
          </button>
        </div>

        <p className="mt-6 pt-5 border-t border-border text-xs text-muted">
          Simulated prices and virtual funds only — no real brokerage orders are placed.
        </p>
      </div>
    </div>
  );
};

export default LoginView;
