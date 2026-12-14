'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

/**
 * Copy-to-clipboard control with a graceful fallback for older mobile browsers
 * and in-app webviews where `navigator.clipboard` is unavailable.
 */
export function CopyButton({
  value,
  label = 'Copy',
  copiedLabel = 'Copied',
  className = '',
}: {
  value: string;
  label?: string;
  copiedLabel?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  const copy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        const field = document.createElement('textarea');
        field.value = value;
        field.setAttribute('readonly', '');
        field.style.position = 'fixed';
        field.style.opacity = '0';
        document.body.appendChild(field);
        field.select();
        field.setSelectionRange(0, value.length);
        document.execCommand('copy');
        document.body.removeChild(field);
      }
      setCopied(true);
      setFailed(false);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setFailed(true);
      window.setTimeout(() => setFailed(false), 2000);
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? copiedLabel : label}
      className={`inline-flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.1em] text-faint transition-colors hover:text-signal ${className}`}
    >
      {copied ? <Check size={10} className="text-up" /> : <Copy size={10} />}
      {copied ? copiedLabel : failed ? 'Press and hold' : label}
    </button>
  );
}
