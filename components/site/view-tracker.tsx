'use client';

import { useEffect } from 'react';

/**
 * Privacy-conscious view beacon. Fires once per mounted article page. The
 * server decides whether the request counts; this component never stores
 * anything locally and sends no identifiers of its own.
 */
export function ViewTracker({ slug }: { slug: string }) {
  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/publications/${encodeURIComponent(slug)}/view`, {
      method: 'POST',
      keepalive: true,
      signal: controller.signal,
      headers: { 'content-type': 'application/json' },
      body: '{}',
    }).catch(() => {
      // A failed beacon must never interrupt reading.
    });
    return () => controller.abort();
  }, [slug]);

  return null;
}
