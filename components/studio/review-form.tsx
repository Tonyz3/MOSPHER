'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Check, Send, X } from 'lucide-react';
import type { ReviewDecision } from '@/lib/publishing/types';

const decisions: { value: ReviewDecision; label: string; hint: string }[] = [
  { value: 'approved', label: 'Approve and publish', hint: 'The publication goes live immediately.' },
  { value: 'changes_requested', label: 'Request changes', hint: 'Returns the publication to the creator as a draft.' },
  { value: 'rejected', label: 'Reject', hint: 'Marks the submission rejected with your feedback.' },
];

export function ReviewForm({ articleId }: { articleId: string }) {
  const router = useRouter();
  const [decision, setDecision] = useState<ReviewDecision>('approved');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    setFieldError(null);
    try {
      const response = await fetch(`/api/studio/articles/${articleId}/review`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ decision, note }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        fields?: Record<string, string>;
      };
      if (!response.ok) {
        setError(payload.error ?? 'Could not record the decision.');
        setFieldError(payload.fields?.note ?? payload.fields?.decision ?? null);
        return;
      }
      router.push('/studio/review');
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="border border-line">
      <div className="border-b border-line px-4 py-3">
        <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
          Editorial decision
        </h2>
        <p className="mt-1 text-[10.5px] leading-relaxed text-faint">
          You cannot approve a publication you authored. Decisions are append-only and attributed
          to your account.
        </p>
      </div>
      <div className="space-y-3 p-4">
        <fieldset>
          <legend className="label">Decision</legend>
          <div className="space-y-1.5">
            {decisions.map((option) => (
              <label
                key={option.value}
                className={`flex cursor-pointer items-start gap-2.5 border px-3 py-2 ${
                  decision === option.value
                    ? 'border-signal/50 bg-signal/[0.05]'
                    : 'border-line hover:border-line-strong'
                }`}
              >
                <input
                  type="radio"
                  name="decision"
                  value={option.value}
                  checked={decision === option.value}
                  onChange={() => setDecision(option.value)}
                  className="mt-0.5 accent-[#1d3fbf]"
                />
                <span>
                  <span className="block text-[11.5px] text-paper">{option.label}</span>
                  <span className="mt-0.5 block text-[10px] text-faint">{option.hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor="review-note" className="label">
            Feedback {decision === 'approved' ? '· optional' : '· required'}
          </label>
          <textarea
            id="review-note"
            rows={5}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="What should the creator know about this decision?"
            className="input min-h-[120px] py-2 text-[11.5px]"
            aria-invalid={Boolean(fieldError)}
          />
          {fieldError && <p className="mt-1.5 text-[11px] text-down">{fieldError}</p>}
        </div>

        {error && (
          <p role="alert" className="border-l-2 border-down/60 bg-down/5 px-3 py-2 text-[11px] text-down">
            {error}
          </p>
        )}

        <div className="flex items-center gap-2 border-t border-line pt-3">
          <button
            type="button"
            onClick={submit}
            disabled={busy || (decision !== 'approved' && note.trim().length < 10)}
            className="btn btn-signal h-9 px-3 text-[11px] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {decision === 'approved' ? <Check size={13} /> : decision === 'rejected' ? <X size={13} /> : <Send size={13} />}
            {busy ? 'Recording…' : 'Record decision'}
          </button>
          <p className="text-[10px] text-faint">
            {decision !== 'approved' && note.trim().length < 10
              ? 'Add at least 10 characters of feedback.'
              : 'The creator sees this feedback in their studio.'}
          </p>
        </div>
      </div>
    </section>
  );
}
