"use client";

import { FormEvent, useEffect, useState } from "react";

type Props = {
  initialValue: string;
  onSubmit: (account: string) => void;
};

export function AccountInput({ initialValue, onSubmit }: Props) {
  const [value, setValue] = useState(initialValue);

  useEffect(() => {
    setValue(initialValue);
  }, [initialValue]);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) return;
    onSubmit(trimmed);
  }

  return (
    <form onSubmit={handleSubmit} className="flex gap-2" role="search" aria-label="Explore account">
      <label htmlFor="account" className="sr-only">
        GitHub user or organization
      </label>
      <input
        id="account"
        data-testid="account-input"
        type="text"
        autoComplete="off"
        spellCheck={false}
        placeholder="GitHub user or org (e.g. vercel)"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="flex-1 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm shadow-sm placeholder:text-zinc-400 focus:border-zinc-500 focus:outline-none focus:ring-1 focus:ring-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
      />
      <button
        type="submit"
        data-testid="account-submit"
        className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
      >
        Explore
      </button>
    </form>
  );
}
