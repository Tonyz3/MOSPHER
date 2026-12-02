'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Check, Save } from 'lucide-react';
import type { BackendMode, PublishingProfile } from '@/lib/publishing/types';

export function ProfileForm({
  profile,
  backend,
}: {
  profile: PublishingProfile;
  backend: BackendMode;
}) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [username, setUsername] = useState(profile.username);
  const [bio, setBio] = useState(profile.bio);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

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
        body: JSON.stringify({ displayName, username, bio }),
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

  return (
    <form onSubmit={onSubmit} className="mt-6 grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="border border-line bg-panel/20 p-4 sm:p-5">
        <div className="space-y-4">
          <div>
            <label htmlFor="profile-name" className="label">
              Display name
            </label>
            <input
              id="profile-name"
              className="input"
              value={displayName}
              onChange={(event) => {
                setDisplayName(event.target.value);
                setSaved(false);
              }}
              aria-invalid={Boolean(errors.displayName)}
            />
            {errors.displayName && (
              <p className="mt-1.5 text-[11px] text-down">{errors.displayName}</p>
            )}
          </div>

          <div>
            <label htmlFor="profile-username" className="label">
              Username
            </label>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[12px] text-faint">@</span>
              <input
                id="profile-username"
                className="input"
                value={username}
                onChange={(event) => {
                  setUsername(event.target.value.toLowerCase());
                  setSaved(false);
                }}
                aria-invalid={Boolean(errors.username)}
                autoComplete="username"
              />
            </div>
            <p className="mt-1.5 text-[10px] text-faint">
              Appears on every byline. 3–30 lowercase letters, numbers, hyphens or underscores.
            </p>
            {errors.username && <p className="mt-1.5 text-[11px] text-down">{errors.username}</p>}
          </div>

          <div>
            <label htmlFor="profile-bio" className="label">
              Bio
            </label>
            <textarea
              id="profile-bio"
              rows={5}
              className="input min-h-[120px] py-3"
              value={bio}
              onChange={(event) => {
                setBio(event.target.value);
                setSaved(false);
              }}
              placeholder="What do you cover, and how do you report it?"
              aria-invalid={Boolean(errors.bio)}
            />
            <div className="mt-1.5 flex items-center justify-between">
              {errors.bio ? (
                <p className="text-[11px] text-down">{errors.bio}</p>
              ) : (
                <p className="text-[10px] text-faint">
                  Shown on your creator profile when public profiles ship.
                </p>
              )}
              <span className="font-mono text-[9px] text-faint">{bio.length}/400</span>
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
              <span role="status" className="inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-up">
                <Check size={11} /> Saved
              </span>
            )}
          </div>
        </div>
      </div>

      <aside className="space-y-4">
        <section className="border border-line p-4">
          <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">Account</h2>
          <dl className="mt-3 space-y-3">
            {[
              { term: 'Email', value: profile.email ?? 'Managed by Supabase Auth' },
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

        <section className="border border-line bg-panel/30 p-4">
          <p className="font-mono text-[8px] uppercase leading-relaxed tracking-[0.1em] text-faint">
            {backend === 'supabase'
              ? 'Profile rows live in Supabase and are protected by row-level security. Only you can update your own row.'
              : 'Profile rows live in the local development store. Supabase is not configured in this environment.'}
          </p>
        </section>
      </aside>
    </form>
  );
}
