"use client";

type Props = {
  value: string;
  onChange: (value: string) => void;
  resultCount: number;
  totalCount: number;
};

export function SearchBar({ value, onChange, resultCount, totalCount }: Props) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor="repo-search" className="sr-only">
        Filter repositories
      </label>
      <input
        id="repo-search"
        data-testid="search-input"
        type="search"
        placeholder="Filter loaded repos by name…"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm shadow-sm placeholder:text-zinc-400 focus:border-zinc-500 focus:outline-none focus:ring-1 focus:ring-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
      />
      <p className="text-xs text-zinc-500 dark:text-zinc-400" data-testid="result-count">
        Showing {resultCount} of {totalCount}
      </p>
    </div>
  );
}
