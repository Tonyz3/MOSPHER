'use client';

import { useId, useState, type FormEvent } from 'react';
import { ArrowRight } from 'lucide-react';

const STORAGE_KEY = 'mospher:newsletter';

export function NewsletterForm({
  compact = false,
  showTitle = true,
}: {
  compact?: boolean;
  showTitle?: boolean;
}) {
  const fieldId = useId();
  const statusId = useId();
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'error' | 'success'>('idle');
  const [message, setMessage] = useState('');

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = email.trim();
    const valid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);

    if (!valid) {
      setStatus('error');
      setMessage('Enter a valid email address.');
      return;
    }

    try {
      const existing = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '[]') as string[];
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...new Set([...existing, value])]));
      setStatus('success');
      setMessage('You are on the preview list. This build stores sign-ups in your browser only.');
      setEmail('');
    } catch {
      setStatus('success');
      setMessage('You are on the preview list. This build has no mailing backend yet.');
      setEmail('');
    }
  };

  return (
    <form onSubmit={onSubmit} noValidate>
      {showTitle && !compact && (
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-signal">The Sunday brief</p>
      )}
      {showTitle && (
        <p
          className={
            compact
              ? 'text-[13px] text-muted'
              : 'mt-2 font-display text-[1.6rem] leading-tight text-paper'
          }
        >
          One email. The week’s signal.
        </p>
      )}
      <div className="mt-4 flex items-center gap-2 border-b border-line-strong pb-2 focus-within:border-paper">
        <label htmlFor={fieldId} className="sr-only">
          Email address
        </label>
        <input
          id={fieldId}
          type="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            setStatus('idle');
          }}
          placeholder="you@desk.com"
          autoComplete="email"
          aria-invalid={status === 'error'}
          aria-describedby={statusId}
          className="h-9 w-full bg-transparent text-sm text-paper outline-none placeholder:text-faint focus-visible:outline-none"
        />
        <button
          type="submit"
          className="group flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line-strong text-paper transition-colors hover:border-signal hover:bg-signal hover:text-ink"
          aria-label="Subscribe to the Sunday brief"
        >
          <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
        </button>
      </div>
      <p
        id={statusId}
        role="status"
        className={`mt-2 min-h-[1.25rem] text-[11px] leading-snug ${
          status === 'error' ? 'text-down' : status === 'success' ? 'text-up' : 'text-faint'
        }`}
      >
        {message || 'No promotions. Unsubscribe in one click.'}
      </p>
    </form>
  );
}
