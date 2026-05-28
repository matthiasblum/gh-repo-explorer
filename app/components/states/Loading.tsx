export function Loading() {
  return (
    <div
      data-testid="loading"
      role="status"
      aria-live="polite"
      aria-label="Loading repositories"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2"
    >
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="animate-pulse rounded-lg border border-zinc-200 p-4 dark:border-zinc-800"
        >
          <div className="h-4 w-1/2 rounded bg-zinc-200 dark:bg-zinc-800" />
          <div className="mt-3 h-3 w-full rounded bg-zinc-100 dark:bg-zinc-900" />
          <div className="mt-2 h-3 w-3/4 rounded bg-zinc-100 dark:bg-zinc-900" />
          <div className="mt-4 flex gap-3">
            <div className="h-3 w-16 rounded bg-zinc-100 dark:bg-zinc-900" />
            <div className="h-3 w-10 rounded bg-zinc-100 dark:bg-zinc-900" />
          </div>
        </div>
      ))}
    </div>
  );
}
