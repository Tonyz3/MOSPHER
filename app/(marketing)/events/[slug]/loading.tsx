export default function EventLoading() {
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading the event record…</span>
      <div className="border-b border-line">
        <div className="shell py-9 lg:py-12">
          <div className="animate-pulse" aria-hidden="true">
            <div className="h-2 w-40 bg-line/80" />
            <div className="mt-6 flex gap-2">
              <div className="h-5 w-20 rounded-full bg-line/80" />
              <div className="h-5 w-24 rounded-full bg-line/80" />
            </div>
            <div className="mt-5 h-12 w-full max-w-2xl bg-line/80" />
            <div className="mt-3 h-12 w-2/3 max-w-xl bg-line/80" />
            <div className="mt-5 h-3 w-full max-w-xl bg-line/70" />
          </div>
        </div>
      </div>
      <div className="shell grid grid-cols-1 gap-12 py-10 lg:grid-cols-[minmax(0,1fr)_320px] lg:py-14">
        <div className="space-y-6">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="animate-pulse space-y-3 border-b border-line pb-6" aria-hidden="true">
              <div className="h-2 w-32 bg-line/80" />
              <div className="h-5 w-2/3 bg-line/80" />
              <div className="h-3 w-full bg-line/70" />
            </div>
          ))}
        </div>
        <div className="space-y-4">
          {Array.from({ length: 2 }).map((_, index) => (
            <div key={index} className="animate-pulse space-y-3 border border-line p-4" aria-hidden="true">
              <div className="h-2 w-24 bg-line/80" />
              <div className="h-3 w-full bg-line/70" />
              <div className="h-3 w-4/5 bg-line/70" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
