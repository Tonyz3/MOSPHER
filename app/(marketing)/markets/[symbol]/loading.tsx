export default function AssetLoading() {
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading asset market data…</span>

      <div className="border-b border-line">
        <div className="shell py-8 lg:py-10">
          <div className="h-2 w-28 animate-pulse bg-line/80" aria-hidden="true" />
          <div className="mt-6 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <div className="animate-pulse" aria-hidden="true">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-full bg-line/80" />
                <div className="space-y-2">
                  <div className="h-7 w-40 bg-line/80" />
                  <div className="h-2 w-32 bg-line/70" />
                </div>
              </div>
              <div className="mt-6 h-12 w-48 bg-line/80" />
              <div className="mt-3 h-2 w-64 bg-line/70" />
            </div>
            <div className="flex gap-2">
              <div className="h-7 w-20 animate-pulse rounded-full bg-line/70" aria-hidden="true" />
              <div className="h-7 w-24 animate-pulse rounded-full bg-line/70" aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>

      <div className="shell grid grid-cols-1 gap-10 py-10 lg:grid-cols-[minmax(0,1fr)_320px] lg:py-12">
        <div className="min-w-0">
          <div className="border border-line p-4">
            <div className="h-2 w-32 animate-pulse bg-line/80" aria-hidden="true" />
            <div className="mt-4 h-72 animate-pulse border border-line/60 bg-panel/40" aria-hidden="true" />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-px border border-line bg-line sm:grid-cols-4">
            {Array.from({ length: 8 }).map((_, index) => (
              <div key={index} className="animate-pulse space-y-2 bg-ink px-4 py-3.5" aria-hidden="true">
                <div className="h-2 w-16 bg-line/80" />
                <div className="h-3 w-20 bg-line/80" />
              </div>
            ))}
          </div>
          <div className="mt-10 max-w-2xl animate-pulse space-y-3" aria-hidden="true">
            <div className="h-6 w-48 bg-line/80" />
            <div className="h-3 w-full bg-line/70" />
            <div className="h-3 w-5/6 bg-line/70" />
            <div className="h-3 w-2/3 bg-line/70" />
          </div>
        </div>

        <div className="space-y-5">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="animate-pulse space-y-3 border border-line p-4" aria-hidden="true">
              <div className="h-2 w-24 bg-line/80" />
              <div className="h-3 w-full bg-line/70" />
              <div className="h-3 w-4/5 bg-line/70" />
              <div className="h-3 w-3/5 bg-line/70" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
