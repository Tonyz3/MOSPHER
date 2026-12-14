export default function EventsLoading() {
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading the event tracker…</span>
      <div className="border-b border-line">
        <div className="shell grid grid-cols-1 gap-8 py-12 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-end lg:py-16">
          <div className="animate-pulse" aria-hidden="true">
            <div className="h-2 w-32 bg-line/80" />
            <div className="mt-6 h-12 w-full max-w-lg bg-line/80" />
            <div className="mt-3 h-12 w-2/3 max-w-sm bg-line/80" />
            <div className="mt-6 h-3 w-full max-w-xl bg-line/70" />
            <div className="mt-2 h-3 w-3/4 max-w-md bg-line/70" />
          </div>
          <div className="grid grid-cols-4 gap-4 border-t border-line pt-4 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="animate-pulse space-y-2" aria-hidden="true">
                <div className="h-2 w-14 bg-line/80" />
                <div className="h-6 w-10 bg-line/80" />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="shell py-10 lg:py-14">
        <div className="grid grid-cols-1 gap-px bg-line md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="animate-pulse space-y-3 bg-ink p-5" aria-hidden="true">
              <div className="h-2 w-24 bg-line/80" />
              <div className="h-6 w-full bg-line/80" />
              <div className="h-3 w-5/6 bg-line/70" />
              <div className="h-3 w-2/3 bg-line/70" />
            </div>
          ))}
        </div>
        <div className="mt-10 space-y-px bg-line">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="animate-pulse space-y-3 bg-ink p-5" aria-hidden="true">
              <div className="h-2 w-40 bg-line/80" />
              <div className="h-6 w-3/4 bg-line/80" />
              <div className="h-3 w-1/2 bg-line/70" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
