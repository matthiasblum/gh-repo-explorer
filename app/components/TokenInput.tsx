"use client";

import { useId, useState } from "react";

type Props = {
  value: string;
  onChange: (value: string) => void;
};

export function TokenInput({ value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const inputId = useId();

  return (
    <details
      open={open}
      onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}
      className="rounded-md border border-zinc-200 bg-zinc-50 text-sm dark:border-zinc-800 dark:bg-zinc-900"
    >
      <summary
        data-testid="token-toggle"
        className="cursor-pointer select-none px-3 py-2 text-zinc-700 dark:text-zinc-300"
      >
        Optional GitHub token {value ? "(set)" : ""}
      </summary>
      <div className="border-t border-zinc-200 px-3 py-3 dark:border-zinc-800">
        <label htmlFor={inputId} className="block text-xs text-zinc-600 dark:text-zinc-400">
          Paste a personal access token to raise the rate limit (60 → 5,000 / hour). Never saved.
        </label>
        <input
          id={inputId}
          data-testid="token-input"
          type="password"
          autoComplete="off"
          spellCheck={false}
          placeholder="ghp_…"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="mt-2 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm placeholder:text-zinc-400 focus:border-zinc-500 focus:outline-none focus:ring-1 focus:ring-zinc-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
        />
      </div>
    </details>
  );
}
