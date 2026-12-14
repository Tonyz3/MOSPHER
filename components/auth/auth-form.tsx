'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { ArrowRight, ArrowUpRight, Eye, EyeOff } from 'lucide-react';
import type { BackendMode } from '@/lib/publishing/types';

type Mode = 'login' | 'signup';

export function AuthForm({
  mode,
  context,
  backend,
  next,
}: {
  mode: Mode;
  context?: string;
  backend: BackendMode;
  next?: string;
}) {
  const router = useRouter();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showPassword, setShowPassword] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState(false);

  const update = (field: keyof typeof form, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: '' }));
    setServerError(null);
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (mode === 'signup' && form.name.trim().length < 2) {
      nextErrors.name = 'Enter the name you publish under.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (form.password.length < 8) nextErrors.password = 'Use at least 8 characters.';
    if (mode === 'signup' && !accepted) {
      nextErrors.terms = 'Agree to the terms and privacy notice to continue.';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);
    setServerError(null);
    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          password: form.password,
        }),
      });
      const payload = (await response.json()) as {
        error?: string;
        fields?: Record<string, string>;
        requiresConfirmation?: boolean;
      };
      if (!response.ok) {
        setErrors(payload.fields ?? {});
        setServerError(payload.error ?? 'Could not complete that request.');
        return;
      }
      if (payload.requiresConfirmation) {
        setConfirmation(true);
        return;
      }
      router.push(next && next.startsWith('/') && !next.startsWith('//') ? next : '/studio');
      router.refresh();
    } catch {
      setServerError('The server could not be reached. Try again.');
    } finally {
      setLoading(false);
    }
  };

  if (confirmation) {
    return (
      <div className="border border-line bg-panel/30 p-6" role="status">
        <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-signal">
          Confirm your email
        </span>
        <h2 className="mt-3 font-display text-2xl leading-tight text-paper">
          One more step.
        </h2>
        <p className="mt-2 text-[12.5px] leading-relaxed text-muted">
          We sent a confirmation link to <span className="text-paper">{form.email}</span>.
          Open it, then sign in to reach the Creator Studio. No draft is visible until the
          account is confirmed.
        </p>
        <div className="mt-5 flex flex-col gap-2">
          <Link href="/login" className="btn btn-primary w-full">
            Go to sign in
            <ArrowUpRight size={14} />
          </Link>
          <Link href="/" className="btn btn-outline w-full">
            Back to the homepage
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      {context && (
        <p className="mb-4 border-l-2 border-signal/60 bg-panel/40 px-3 py-2 font-mono text-[9px] uppercase tracking-[0.12em] text-muted">
          {context}
        </p>
      )}

      <p className="mb-2 font-mono text-[9px] uppercase tracking-[0.16em] text-signal">
        Email &amp; password
      </p>
      <h1 className="font-display text-[clamp(2rem,4vw,2.7rem)] leading-none text-paper">
        {mode === 'login' ? 'Welcome back.' : 'Create your account.'}
      </h1>
      <p className="mt-2 text-[12.5px] leading-relaxed text-muted">
        {mode === 'login'
          ? 'Sign in with the email and password you registered to reach your drafts, verification queue and publication.'
          : 'Create your creator account with an email and password. Free to start; every story carries its sources and verification state.'}
      </p>

      <div className="mt-7 space-y-4">
        {mode === 'signup' && (
          <div>
            <label htmlFor="auth-name" className="label">
              Name
            </label>
            <input
              id="auth-name"
              className="input"
              value={form.name}
              onChange={(event) => update('name', event.target.value)}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? 'auth-name-error' : undefined}
              autoComplete="name"
            />
            {errors.name && (
              <p id="auth-name-error" className="mt-1.5 text-[11px] text-down">
                {errors.name}
              </p>
            )}
          </div>
        )}

        <div>
          <label htmlFor="auth-email" className="label">
            Email
          </label>
          <input
            id="auth-email"
            type="email"
            className="input"
            value={form.email}
            onChange={(event) => update('email', event.target.value)}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'auth-email-error' : undefined}
            autoComplete="email"
          />
          {errors.email && (
            <p id="auth-email-error" className="mt-1.5 text-[11px] text-down">
              {errors.email}
            </p>
          )}
        </div>

        <div>
          <div className="flex items-baseline justify-between">
            <label htmlFor="auth-password" className="label">
              Password
            </label>
            {mode === 'login' && (
              <a
                href="mailto:desk@mospher.news?subject=Password%20reset"
                className="mb-2 text-[10px] text-faint hover:text-paper"
              >
                Forgot?
              </a>
            )}
          </div>
          <div className="relative">
            <input
              id="auth-password"
              type={showPassword ? 'text' : 'password'}
              className="input pr-11"
              value={form.password}
              onChange={(event) => update('password', event.target.value)}
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? 'auth-password-error' : undefined}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            />
            <button
              type="button"
              onClick={() => setShowPassword((current) => !current)}
              className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center text-faint hover:text-paper"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
          {errors.password && (
            <p id="auth-password-error" className="mt-1.5 text-[11px] text-down">
              {errors.password}
            </p>
          )}
          {mode === 'signup' && !errors.password && (
            <p className="mt-1.5 text-[10px] text-faint">At least 8 characters.</p>
          )}
        </div>

        {mode === 'login' ? (
          <label className="flex items-center gap-2 text-[11px] text-muted">
            <input type="checkbox" className="h-3.5 w-3.5 accent-[#1d3fbf]" defaultChecked />
            Keep me signed in on this device
          </label>
        ) : (
          <div>
            <label className="flex items-start gap-2 text-[11px] leading-relaxed text-muted">
              <input
                type="checkbox"
                checked={accepted}
                onChange={(event) => {
                  setAccepted(event.target.checked);
                  setErrors((current) => ({ ...current, terms: '' }));
                }}
                className="mt-0.5 h-3.5 w-3.5 accent-[#1d3fbf]"
              />
              <span>
                I agree to the{' '}
                <Link href="/legal/terms" className="text-paper underline decoration-signal underline-offset-2">
                  terms
                </Link>{' '}
                and{' '}
                <Link href="/legal/privacy" className="text-paper underline decoration-signal underline-offset-2">
                  privacy notice
                </Link>
                .
              </span>
            </label>
            {errors.terms && <p className="mt-1.5 text-[11px] text-down">{errors.terms}</p>}
          </div>
        )}

        {serverError && (
          <p role="alert" className="border-l-2 border-down/60 bg-down/5 px-3 py-2 text-[11.5px] leading-relaxed text-down">
            {serverError}
          </p>
        )}
      </div>

      <button type="submit" disabled={loading} className="btn btn-primary mt-5 w-full disabled:opacity-50">
        {loading ? 'Working…' : mode === 'login' ? 'Sign in' : 'Create account'}
        {!loading && <ArrowRight size={14} />}
      </button>

      <p className="mt-4 text-center text-[10.5px] leading-relaxed text-faint">
        No wallet needed. Wallet connection is optional, separate from your account, and only
        used for payments or payouts.
      </p>

      <p className="mt-2 text-center font-mono text-[8.5px] uppercase tracking-[0.1em] text-faint">
        {backend === 'supabase'
          ? 'Email and password · accounts secured by MOSPHER'
          : 'Development preview · accounts stored locally'}
      </p>

      <p className="mt-6 border-t border-line pt-4 text-center text-[11.5px] text-muted">
        {mode === 'login' ? (
          <>
            No account yet?{' '}
            <Link href="/signup" className="text-paper hover:text-signal">
              Create one
            </Link>
          </>
        ) : (
          <>
            Already a creator?{' '}
            <Link href="/login" className="text-paper hover:text-signal">
              Sign in
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
