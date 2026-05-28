"use client";

type Props = {
  page: number;
  pageCount: number;
  onChange: (page: number) => void;
};

export function Pagination({ page, pageCount, onChange }: Props) {
  if (pageCount <= 1) return null;

  const canPrev = page > 1;
  const canNext = page < pageCount;

  return (
    <nav
      data-testid="pagination"
      aria-label="Pagination"
      className="flex items-center justify-between gap-3 text-sm"
    >
      <button
        type="button"
        data-testid="page-prev"
        onClick={() => onChange(page - 1)}
        disabled={!canPrev}
        className="rounded-md border border-zinc-300 px-3 py-1.5 disabled:cursor-not-allowed disabled:opacity-40 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
      >
        ← Prev
      </button>
      <span data-testid="page-indicator" className="text-zinc-600 dark:text-zinc-400">
        Page {page} of {pageCount}
      </span>
      <button
        type="button"
        data-testid="page-next"
        onClick={() => onChange(page + 1)}
        disabled={!canNext}
        className="rounded-md border border-zinc-300 px-3 py-1.5 disabled:cursor-not-allowed disabled:opacity-40 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
      >
        Next →
      </button>
    </nav>
  );
}
