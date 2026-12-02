'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { ArrowRight, ArrowUpRight, Eye, EyeOff } from 'lucide-react';

type Mode = 'login' | 'signup';

export function AuthForm({ mode, context }: { mode: Mode; context?: string }) {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showPassword, setShowPassword] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const update = (field: keyof typeof form, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: '' }));
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (mode === 'signup' && form.name.trim().length < 2) next.name = 'Enter the name you publish under.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) next.email = 'Enter a valid email address.';
    if (form.password.length < 8) next.password = 'Use at least 8 characters.';
    setErrors(next);
    if (Object.keys(next).length === 0) setSubmitted(true);
  };

  if (submitted) {
    return (
      <div className="border border-line bg-panel/30 p-6">
        <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-signal">Preview build</span>
        <h2 className="mt-3 font-display text-2xl leading-tight text-paper">
          Auth isn’t wired up yet.
        </h2>
        <p className="mt-2 text-[12.5px] leading-relaxed text-muted">
          The interface validates your details, but this build has no authentication service. No
          account was created and no password was sent anywhere. You can still explore the product
          through the Studio demo.
        </p>
        <div className="mt-5 flex flex-col gap-2">
          <Link href="/studio" className="btn btn-primary w-full">
            Open the Studio demo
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

      <h1 className="font-display text-[clamp(2rem,4vw,2.7rem)] leading-none text-paper">
        {mode === 'login' ? 'Welcome back.' : 'Create your account.'}
      </h1>
      <p className="mt-2 text-[12.5px] text-muted">
        {mode === 'login'
          ? 'Sign in to your watchlist, notes and publication.'
          : 'Free to read. Upgrade when you need the full archive.'}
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
              <a href="mailto:desk@mospher.news?subject=Password%20reset" className="mb-2 text-[10px] text-faint hover:text-paper">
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
          <label className="flex items-start gap-2 text-[11px] leading-relaxed text-muted">
            <input type="checkbox" required className="mt-0.5 h-3.5 w-3.5 accent-[#1d3fbf]" />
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
        )}
      </div>

      <button type="submit" className="btn btn-primary mt-5 w-full">
        {mode === 'login' ? 'Sign in' : 'Create free account'}
        <ArrowRight size={14} />
      </button>

      <p className="mt-3 text-center font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
        Preview build · no account is created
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
            Already a reader?{' '}
            <Link href="/login" className="text-paper hover:text-signal">
              Sign in
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
