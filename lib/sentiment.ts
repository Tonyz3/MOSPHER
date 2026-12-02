export type SentimentReading = {
  value: number;
  label: string;
  updatedAt: string;
  source: 'alternative.me';
};

type FearGreedResponse = {
  data?: Array<{
    value?: string;
    value_classification?: string;
    timestamp?: string;
  }>;
};

/**
 * Alternative.me publishes the Crypto Fear & Greed Index as a free JSON feed.
 * It is a market-sentiment input, not a MOSPHER editorial judgement, and the UI
 * always attributes it. Unreachable = null, never a fabricated number.
 */
export const getSentiment = async (): Promise<SentimentReading | null> => {
  try {
    const response = await fetch('https://api.alternative.me/fng/?limit=1&format=json', {
      headers: { accept: 'application/json' },
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as FearGreedResponse;
    const entry = payload.data?.[0];
    const value = Number(entry?.value);
    if (!Number.isFinite(value) || !entry?.value_classification) return null;

    return {
      value,
      label: entry.value_classification,
      updatedAt: entry.timestamp
        ? new Date(Number(entry.timestamp) * 1000).toISOString()
        : new Date().toISOString(),
      source: 'alternative.me',
    };
  } catch {
    return null;
  }
};
