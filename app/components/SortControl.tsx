"use client";

import type { SortKey } from "../lib/types";

type Props = {
  value: SortKey;
  onChange: (value: SortKey) => void;
};

const OPTIONS: Array<{ value: SortKey; label: string }> = [
  { value: "pushed:desc", label: "Recently pushed" },
  { value: "pushed:asc", label: "Earliest pushed" },
  { value: "stars:desc", label: "Most stars" },
  { value: "stars:asc", label: "Fewest stars" },
  { value: "forks:desc", label: "Most forks" },
  { value: "forks:asc", label: "Fewest forks" },
  { value: "name:asc", label: "Name (A → Z)" },
  { value: "name:desc", label: "Name (Z → A)" },
];

export function SortControl({ value, onChange }: Props) {
  return (
    <div className="flex items-center gap-2 text-sm">
      <label htmlFor="sort" className="text-zinc-600 dark:text-zinc-400">
        Sort by
      </label>
      <select
        id="sort"
        data-testid="sort-select"
        value={value}
        onChange={(e) => onChange(e.target.value as SortKey)}
        className="rounded-md border border-zinc-300 bg-white px-2 py-1.5 shadow-sm focus:border-zinc-500 focus:outline-none focus:ring-1 focus:ring-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
      >
        {OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}
