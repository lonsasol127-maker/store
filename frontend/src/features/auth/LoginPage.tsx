import { FormAlert, Input, Label } from '@/components/ui/Field';
import { apiFetch } from '@/lib/api';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { clearDevSession } from './devSession';
import { clearStoredTenant } from '@/lib/tenantStorage';
import { Eye, EyeOff } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthLayout } from './AuthLayout';
import { SupabaseConfigNotice } from './SupabaseConfigNotice';
import { redirectAfterAuth } from './redirectAfterAuth';
import { useNavigate } from 'react-router-dom';

export function LoginPage({ initialMode = 'login' }: { initialMode?: 'login' | 'forgot' }) {
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'forgot'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetNote, setResetNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  if (!isSupabaseConfigured || !supabase) {
    return (
      <AuthLayout
        page="login"
        title="Sign-in isn’t ready yet"
        subtitle="Supabase authentication keys are missing from this deployment."
      >
        <SupabaseConfigNotice />
      </AuthLayout>
    );
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    clearDevSession();
    clearStoredTenant();

    try {
      const client = supabase!;
      const { error: signInError } = await client.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError) throw signInError;
      await redirectAfterAuth(navigate);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Authentication failed';
      setError(message);
    } finally {
      setLoading(false);
    }
  }

  async function onForgotSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setResetNotice(null);
    setLoading(true);
    try {
      const res = await apiFetch('/public/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), note: resetNote.trim() || undefined }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body?.error?.message ?? `HTTP ${res.status}`);
      }
      setResetNotice(
        body?.message ??
          'If an account exists for that email, a password reset request has been sent to your salon admin or superadmin.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send reset request');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      page="login"
      title={mode === 'forgot' ? 'Reset your password' : 'Welcome back'}
      subtitle={
        mode === 'forgot'
          ? 'Staff requests go to your salon Owner or Manager. Owner and Manager requests go to Superadmin.'
          : 'Sign in with the email and password for your workspace.'
      }
      footer={
        <p className="text-center text-sm text-muted">
          Need access?{' '}
          <Link to="/request-access" className="font-semibold text-sky2">
            Request access from superadmin
          </Link>
        </p>
      }
    >
      {error ? <FormAlert>{error}</FormAlert> : null}
      {resetNotice ? <FormAlert tone="success">{resetNotice}</FormAlert> : null}

      {mode === 'forgot' ? (
        <form className="auth-form-fields auth-form-fields--single" onSubmit={onForgotSubmit}>
          <div>
            <Label htmlFor="forgot-email">Work email</Label>
            <Input
              id="forgot-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="forgot-note">Note for admin (optional)</Label>
            <Input
              id="forgot-note"
              type="text"
              placeholder="e.g. phone number or salon branch"
              value={resetNote}
              onChange={(e) => setResetNote(e.target.value)}
            />
          </div>
          <button type="submit" disabled={loading} className="btn-primary btn-full !h-11">
            {loading ? 'Sending request…' : 'Send reset request'}
          </button>
          <button
            type="button"
            className="btn-ghost btn-full !h-10"
            onClick={() => {
              setMode('login');
              setError(null);
              setResetNotice(null);
            }}
          >
            Back to sign in
          </button>
        </form>
      ) : (
        <form className="auth-form-fields auth-form-fields--single" onSubmit={onSubmit}>
          <div>
            <Label htmlFor="login-email">Email</Label>
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div>
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="login-password">Password</Label>
              <button
                type="button"
                className="text-[12px] font-semibold text-sky2 hover:underline mb-1.5"
                onClick={() => {
                  setMode('forgot');
                  setError(null);
                  setResetNotice(null);
                }}
              >
                Forgot password?
              </button>
            </div>
            <div className="relative">
              <Input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="!pr-11"
                minLength={6}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 icon-btn"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <button type="submit" disabled={loading} className="btn-primary btn-full !h-11">
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}