'use client';

import { useState, type FormEvent } from 'react';
import { ArrowUpRight } from 'lucide-react';

const topics = ['General enquiry', 'Correction', 'News tip', 'Creator application', 'Membership & billing', 'Press'];

export function ContactForm() {
  const [form, setForm] = useState({ name: '', email: '', topic: topics[0], message: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<'idle' | 'handoff'>('idle');

  const update = (field: keyof typeof form, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: '' }));
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = 'Add your name so we know who we are replying to.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) next.email = 'Enter a valid email address.';
    if (form.message.trim().length < 20) next.message = 'Give us at least a sentence of context.';

    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const subject = `[${form.topic}] Message from ${form.name}`;
    const body = `${form.message}\n\n— ${form.name}\n${form.email}`;
    window.location.href = `mailto:desk@mospher.news?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setStatus('handoff');
  };

  return (
    <form onSubmit={onSubmit} noValidate className="border border-line bg-panel/20 p-5 sm:p-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-name" className="label">
            Name
          </label>
          <input
            id="contact-name"
            className="input"
            value={form.name}
            onChange={(event) => update('name', event.target.value)}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? 'contact-name-error' : undefined}
            autoComplete="name"
          />
          {errors.name && (
            <p id="contact-name-error" className="mt-1.5 text-[11px] text-down">
              {errors.name}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="contact-email" className="label">
            Email
          </label>
          <input
            id="contact-email"
            type="email"
            className="input"
            value={form.email}
            onChange={(event) => update('email', event.target.value)}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'contact-email-error' : undefined}
            autoComplete="email"
          />
          {errors.email && (
            <p id="contact-email-error" className="mt-1.5 text-[11px] text-down">
              {errors.email}
            </p>
          )}
        </div>
      </div>

      <div className="mt-4">
        <label htmlFor="contact-topic" className="label">
          Topic
        </label>
        <select
          id="contact-topic"
          className="input appearance-none"
          value={form.topic}
          onChange={(event) => update('topic', event.target.value)}
        >
          {topics.map((topic) => (
            <option key={topic} value={topic} className="bg-ink text-paper">
              {topic}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-4">
        <label htmlFor="contact-message" className="label">
          Message
        </label>
        <textarea
          id="contact-message"
          rows={6}
          className="w-full resize-y rounded-xs border border-line bg-ink-raised px-3 py-2.5 text-[13px] leading-relaxed text-paper outline-none transition-colors placeholder:text-faint hover:border-line-strong focus:border-paper"
          value={form.message}
          onChange={(event) => update('message', event.target.value)}
          placeholder="What should we know? For corrections, include the claim and a source."
          aria-invalid={Boolean(errors.message)}
          aria-describedby={errors.message ? 'contact-message-error' : undefined}
        />
        {errors.message && (
          <p id="contact-message-error" className="mt-1.5 text-[11px] text-down">
            {errors.message}
          </p>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xs text-[10px] leading-relaxed text-faint">
          This preview build hands your message to your email client. Nothing is stored on the
          server.
        </p>
        <button type="submit" className="btn btn-primary">
          Compose email
          <ArrowUpRight size={14} />
        </button>
      </div>

      <p
        role="status"
        className={`mt-3 min-h-[1rem] text-[11px] leading-relaxed ${status === 'handoff' ? 'text-up' : 'text-faint'}`}
      >
        {status === 'handoff'
          ? 'Opening your email app. If nothing happens, write to desk@mospher.news directly.'
          : ''}
      </p>
    </form>
  );
}
