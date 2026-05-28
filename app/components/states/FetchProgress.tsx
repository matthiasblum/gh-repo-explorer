"use client";

import type { FetchProgress } from "../../lib/types";

type Props = { progress: FetchProgress | null };

export function FetchProgressIndicator({ progress }: Props) {
  const fetched = progress?.fetched ?? 0;
  const totalPages = progress?.totalPages;
  const pagesDone = progress?.pagesDone ?? 0;

  // While we know totalPages, fraction is pagesDone / totalPages (deterministic).
  // Before page 1 lands, totalPages is unknown — fraction reverts to 0 (indeterminate bar).
  const fraction =
    totalPages && totalPages > 0 ? Math.min(1, pagesDone / totalPages) : null;

  return (
    <div
      data-testid="fetch-progress"
      role="status"
      aria-live="polite"
      className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-sm dark:border-zinc-800 dark:bg-zinc-900"
    >
      <p className="font-medium text-zinc-800 dark:text-zinc-100">
        Loading repositories…
      </p>
      <p data-testid="fetch-progress-text" className="mt-1 text-zinc-600 dark:text-zinc-400">
        {progress === null ? (
          <>Fetching first page…</>
        ) : totalPages ? (
          <>
            Fetched <strong>{fetched.toLocaleString()}</strong> so far
            {" — "}
            page <strong>{pagesDone}</strong> of <strong>{totalPages}</strong>
            {" "}
            (~{(totalPages * 100).toLocaleString()} total)
          </>
        ) : (
          <>
            Fetched <strong>{fetched.toLocaleString()}</strong> so far (page{" "}
            <strong>{pagesDone}</strong>)
          </>
        )}
      </p>
      <div
        className="mt-3 h-1.5 w-full overflow-hidden rounded bg-zinc-200 dark:bg-zinc-800"
        aria-hidden="true"
      >
        {fraction !== null ? (
          <div
            data-testid="fetch-progress-bar"
            className="h-full bg-zinc-700 transition-[width] duration-200 dark:bg-zinc-200"
            style={{ width: `${Math.round(fraction * 100)}%` }}
          />
        ) : (
          <div className="h-full w-1/3 animate-pulse bg-zinc-400 dark:bg-zinc-500" />
        )}
      </div>
    </div>
  );
}
