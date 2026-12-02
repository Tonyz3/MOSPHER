const bar = 'bg-line/80';

export function MarketTableSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading market data from CoinGecko…</span>
      <div className="animate-pulse" aria-hidden="true">
        <div className="flex items-center gap-4 border-b border-line pb-3">
          <div className={`h-2 w-5 ${bar}`} />
          <div className={`h-2 w-16 ${bar}`} />
          <div className={`h-2 w-14 ${bar}`} />
          <div className={`ml-auto h-2 w-10 ${bar}`} />
        </div>
        {Array.from({ length: rows }).map((_, index) => (
          <div key={index} className="flex items-center gap-4 border-b border-line/70 py-4">
            <div className={`h-2.5 w-5 ${bar}`} />
            <div className={`h-7 w-7 rounded-full ${bar}`} />
            <div className="min-w-0 flex-1 space-y-2">
              <div className={`h-3 w-28 max-w-[45%] ${bar}`} />
              <div className={`h-2 w-16 ${bar}`} />
            </div>
            <div className={`h-3 w-20 ${bar}`} />
            <div className={`hidden h-3 w-14 sm:block ${bar}`} />
            <div className={`hidden h-3 w-20 md:block ${bar}`} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function MarketPanelSkeleton() {
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading market intelligence…</span>
      <div className="animate-pulse" aria-hidden="true">
        <div className={`h-2 w-32 ${bar}`} />
        <div className={`mt-4 h-8 w-2/3 max-w-md ${bar}`} />
        <div className="mt-8 grid grid-cols-2 gap-px border border-line bg-line sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="space-y-3 bg-ink px-4 py-5">
              <div className={`h-2 w-20 ${bar}`} />
              <div className={`h-6 w-24 ${bar}`} />
              <div className={`h-2 w-16 ${bar}`} />
            </div>
          ))}
        </div>
        <div className="mt-4 space-y-2">
          <div className={`h-2 w-full max-w-lg ${bar}`} />
          <div className={`h-2 w-3/5 max-w-sm ${bar}`} />
        </div>
      </div>
    </div>
  );
}
