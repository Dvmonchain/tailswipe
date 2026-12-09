/** Loading placeholder shaped like a card. */
export function CardSkeleton() {
  const bar = "animate-pulse rounded-md bg-muted";
  return (
    <div
      className="border-border bg-card flex h-full flex-col gap-4 rounded-3xl border p-5"
      role="status"
      aria-label="Loading tokens"
    >
      <div className="flex items-center gap-3">
        <div className="bg-muted size-11 animate-pulse rounded-full" />
        <div className="flex-1 space-y-2">
          <div className={`${bar} h-4 w-32`} />
          <div className={`${bar} h-3 w-20`} />
        </div>
        <div className={`${bar} h-7 w-24 rounded-full`} />
      </div>
      <div className={`${bar} h-9 w-40`} />
      <div className={`${bar} h-14 w-full rounded-lg`} />
      <div className="space-y-2">
        <div className={`${bar} h-4 w-5/6`} />
        <div className={`${bar} h-4 w-4/6`} />
        <div className={`${bar} h-4 w-3/6`} />
      </div>
      <div className={`${bar} h-20 w-full rounded-xl`} />
      <div className="mt-auto grid grid-cols-3 gap-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className={`${bar} h-8`} />
        ))}
      </div>
    </div>
  );
}
