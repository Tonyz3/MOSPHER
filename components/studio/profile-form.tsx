'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { ArrowUpRight, Check, Save, ShieldCheck } from 'lucide-react';
import type { BackendMode, PublishingProfile } from '@/lib/publishing/types';

type ProfileFields = {
  displayName: string;
  username: string;
  bio: string;
  expertise: string;
  location: string;
  avatarUrl: string;
  websiteUrl: string;
  twitterUrl: string;
  telegramUrl: string;
  otherUrl: string;
};

const fieldsFrom = (profile: PublishingProfile): ProfileFields => ({
  displayName: profile.displayName,
  username: profile.username,
  bio: profile.bio,
  expertise: profile.expertise ?? '',
  location: profile.location ?? '',
  avatarUrl: profile.avatarUrl ?? '',
  websiteUrl: profile.websiteUrl ?? '',
  twitterUrl: profile.twitterUrl ?? '',
  telegramUrl: profile.telegramUrl ?? '',
  otherUrl: profile.otherUrl ?? '',
});

export function ProfileForm({
  profile,
  backend,
}: {
  profile: PublishingProfile;
  backend: BackendMode;
}) {
  const router = useRouter();
  const [fields, setFields] = useState<ProfileFields>(fieldsFrom(profile));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof ProfileFields>(key: K, value: ProfileFields[K]) => {
    setFields((current) => ({ ...current, [key]: value }));
    setSaved(false);
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setSaved(false);
    setServerError(null);
    setErrors({});
    try {
      const response = await fetch('/api/studio/profile', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(fields),
      });
      const payload = (await response.json()) as {
        error?: string;
        fields?: Record<string, string>;
      };
      if (!response.ok) {
        setErrors(payload.fields ?? {});
        setServerError(payload.error ?? 'Could not save the profile.');
        return;
      }
      setSaved(true);
      router.refresh();
    } catch {
      setServerError('The server could not be reached. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const textField = (
    key: keyof ProfileFields,
    label: string,
    options: {
      placeholder?: string;
      hint?: string;
      type?: string;
      prefix?: string;
      maxLength?: number;
    } = {},
  ) => (
    <div>
      <label htmlFor={`profile-${key}`} className="label">
        {label}
      </label>
      <div className="flex items-center gap-2">
        {options.prefix && <span className="font-mono text-[12px] text-faint">{options.prefix}</span>}
        <input
          id={`profile-${key}`}
          type={options.type ?? 'text'}
          className="input"
          value={fields[key]}
          maxLength={options.maxLength}
          onChange={(event) => set(key, event.target.value)}
          placeholder={options.placeholder}
          aria-invalid={Boolean(errors[key])}
          autoComplete="off"
        />
      </div>
      {errors[key] ? (
        <p className="mt-1.5 text-[11px] text-down">{errors[key]}</p>
      ) : options.hint ? (
        <p className="mt-1.5 text-[10px] text-faint">{options.hint}</p>
      ) : null}
    </div>
  );

  return (
    <form onSubmit={onSubmit} className="mt-6 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="border border-line bg-panel/20 p-4 sm:p-5">
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {textField('displayName', 'Display name', {
              hint: 'The name readers see on your byline.',
            })}
            {textField('username', 'Username', {
              prefix: '@',
              hint: '3–30 lowercase letters, numbers, hyphens or underscores.',
            })}
          </div>

          <div>
            <label htmlFor="profile-bio" className="label">
              Bio
            </label>
            <textarea
              id="profile-bio"
              rows={5}
              className="input min-h-[120px] py-3"
              value={fields.bio}
              onChange={(event) => set('bio', event.target.value)}
              placeholder="What do you cover, and how do you report it?"
              aria-invalid={Boolean(errors.bio)}
            />
            <div className="mt-1.5 flex items-center justify-between">
              {errors.bio ? (
                <p className="text-[11px] text-down">{errors.bio}</p>
              ) : (
                <p className="text-[10px] text-faint">Shown on your public creator profile.</p>
              )}
              <span className="font-mono text-[9px] text-faint">{fields.bio.length}/400</span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {textField('expertise', 'Expertise · self-declared', {
              placeholder: 'Solana · payments · policy',
              hint: 'A beat you declare. This is not a verified credential.',
              maxLength: 120,
            })}
            {textField('location', 'Location', {
              placeholder: 'Lagos',
              maxLength: 80,
            })}
          </div>

          <div>
            <label htmlFor="profile-avatarUrl" className="label">
              Avatar URL
            </label>
            <input
              id="profile-avatarUrl"
              className="input"
              value={fields.avatarUrl}
              onChange={(event) => set('avatarUrl', event.target.value)}
              placeholder="https://… or /api/media/…"
              aria-invalid={Boolean(errors.avatarUrl)}
            />
            {errors.avatarUrl ? (
              <p className="mt-1.5 text-[11px] text-down">{errors.avatarUrl}</p>
            ) : (
              <p className="mt-1.5 text-[10px] text-faint">
                Optional image. Initials are used when this is blank.
              </p>
            )}
          </div>

          <div className="border-t border-line pt-4">
            <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">
              Public links
            </p>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {textField('websiteUrl', 'Website', { placeholder: 'https://your.site' })}
              {textField('twitterUrl', 'X / Twitter', { placeholder: 'https://x.com/handle' })}
              {textField('telegramUrl', 'Telegram', { placeholder: 'https://t.me/handle' })}
              {textField('otherUrl', 'Other', { placeholder: 'https://…' })}
            </div>
          </div>

          {serverError && (
            <p
              role="alert"
              className="border-l-2 border-down/60 bg-down/5 px-3 py-2 text-[11.5px] leading-relaxed text-down"
            >
              {serverError}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
            <button
              type="submit"
              disabled={saving}
              className="btn btn-primary h-9 px-3 text-[11px] disabled:opacity-50"
            >
              <Save size={13} /> {saving ? 'Saving…' : 'Save profile'}
            </button>
            {saved && (
              <span
                role="status"
                className="inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-up"
              >
                <Check size={11} /> Saved
              </span>
            )}
            <Link
              href={`/creators/${profile.username}`}
              className="ml-auto inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.1em] text-signal hover:text-paper"
            >
              View public profile <ArrowUpRight size={11} />
            </Link>
          </div>
        </div>
      </div>

      <aside className="space-y-4">
        <section className="border border-line p-4">
          <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">Account</h2>
          <dl className="mt-3 space-y-3">
            {[
              { term: 'Email', value: profile.email ?? 'Managed by your MOSPHER account' },
              { term: 'Role', value: profile.role === 'editor' ? 'Editor' : 'Creator' },
              {
                term: 'Created',
                value: new Date(profile.createdAt).toLocaleDateString('en-GB', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                  timeZone: 'UTC',
                }),
              },
            ].map((row) => (
              <div key={row.term}>
                <dt className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
                  {row.term}
                </dt>
                <dd className="mt-1 break-words text-[11.5px] text-paper-dim">{row.value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="border border-line p-4">
          <h2 className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
            <ShieldCheck size={12} className="text-faint" /> Verification
          </h2>
          <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
            {profile.verification === 'verified'
              ? 'Your identity has been verified by the editorial team.'
              : 'Unverified. Expertise is self-declared until an editor verifies your identity.'}
          </p>
          <p className="mt-2 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
            Never granted automatically
          </p>
        </section>

        <section className="border border-line bg-panel/30 p-4">
          <p className="font-mono text-[8px] uppercase leading-relaxed tracking-[0.1em] text-faint">
            {backend === 'supabase'
              ? 'Only you can update your profile. Account and verification details are stored securely.'
              : 'This profile is stored in the preview workspace for this session environment.'}
          </p>
        </section>
      </aside>
    </form>
  );
}
