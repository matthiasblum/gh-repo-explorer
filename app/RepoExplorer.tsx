"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { AccountInput } from "./components/AccountInput";
import { Pagination } from "./components/Pagination";
import { RepoCard } from "./components/RepoCard";
import { SearchBar } from "./components/SearchBar";
import { SortControl } from "./components/SortControl";
import { TokenInput } from "./components/TokenInput";
import { ErrorState } from "./components/states/ErrorState";
import { FetchProgressIndicator } from "./components/states/FetchProgress";
import { fetchRepos } from "./lib/github";
import type {
  FetchErrorKind,
  FetchProgress,
  Repo,
  SortKey,
} from "./lib/types";

const DEFAULT_ACCOUNT = "HDRUK";
const DEFAULT_SORT: SortKey = "pushed:desc";
const PAGE_SIZE = 20;

type Status =
  | { kind: "loading" }
  | { kind: "ok"; repos: Repo[] }
  | { kind: "error"; errorKind: FetchErrorKind; message: string };

function compareRepos(a: Repo, b: Repo, sort: SortKey): number {
  const [field, dir] = sort.split(":") as [string, "asc" | "desc"];
  const mult = dir === "asc" ? 1 : -1;
  switch (field) {
    case "name":
      return a.name.localeCompare(b.name) * mult;
    case "stars":
      return (a.stargazers_count - b.stargazers_count) * mult;
    case "forks":
      return (a.forks_count - b.forks_count) * mult;
    case "pushed": {
      const aTs = Date.parse(a.pushed_at ?? a.updated_at);
      const bTs = Date.parse(b.pushed_at ?? b.updated_at);
      return (aTs - bTs) * mult;
    }
    default:
      return 0;
  }
}

export function RepoExplorer() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const account = (searchParams.get("account") ?? DEFAULT_ACCOUNT).trim() || DEFAULT_ACCOUNT;

  const [status, setStatus] = useState<Status>({ kind: "loading" });
  const [progress, setProgress] = useState<FetchProgress | null>(null);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortKey>(DEFAULT_SORT);
  const [token, setToken] = useState("");
  const [page, setPage] = useState(1);
  const [retryCounter, setRetryCounter] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setStatus({ kind: "loading" });
    setProgress(null);
    setSearch("");
    setPage(1);

    fetchRepos(account, {
      token: token || undefined,
      signal: controller.signal,
      onProgress: (p) => {
        if (!controller.signal.aborted) setProgress(p);
      },
    }).then((result) => {
      if (controller.signal.aborted) return;
      if (result.ok) {
        setStatus({ kind: "ok", repos: result.repos });
      } else {
        setStatus({ kind: "error", errorKind: result.kind, message: result.message });
      }
    });

    return () => controller.abort();
  }, [account, token, retryCounter]);

  const handleAccountSubmit = useCallback(
    (next: string) => {
      if (next === account) {
        setRetryCounter((n) => n + 1);
        return;
      }
      const params = new URLSearchParams();
      params.set("account", next);
      router.replace(`${pathname}?${params.toString()}`);
    },
    [account, pathname, router],
  );

  const handleRetry = useCallback(() => setRetryCounter((n) => n + 1), []);

  const handleSearchChange = useCallback((value: string) => {
    setSearch(value);
    setPage(1);
  }, []);

  const handleSortChange = useCallback((value: SortKey) => {
    setSort(value);
    setPage(1);
  }, []);

  const filtered = useMemo(() => {
    if (status.kind !== "ok") return [] as Repo[];
    const q = search.trim().toLowerCase();
    const base = q
      ? status.repos.filter((r) => r.name.toLowerCase().includes(q))
      : status.repos;
    return [...base].sort((a, b) => compareRepos(a, b, sort));
  }, [status, search, sort]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pageStart = (safePage - 1) * PAGE_SIZE;
  const pageItems = filtered.slice(pageStart, pageStart + PAGE_SIZE);
  const total = status.kind === "ok" ? status.repos.length : 0;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">GitHub Repos Viewer</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Showing public repositories for{" "}
          <span data-testid="current-account" className="font-medium">
            {account}
          </span>
          .
        </p>
      </header>

      <AccountInput initialValue={account} onSubmit={handleAccountSubmit} />

      <TokenInput value={token} onChange={setToken} />

      {status.kind === "ok" ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex-1">
            <SearchBar
              value={search}
              onChange={handleSearchChange}
              resultCount={filtered.length}
              totalCount={total}
            />
          </div>
          <SortControl value={sort} onChange={handleSortChange} />
        </div>
      ) : null}

      <section aria-live="polite" className="flex flex-col gap-4">
        {status.kind === "loading" ? (
          <FetchProgressIndicator progress={progress} />
        ) : null}

        {status.kind === "error" ? (
          <ErrorState
            kind={status.errorKind}
            message={status.message}
            onRetry={handleRetry}
          />
        ) : null}

        {status.kind === "ok" && filtered.length === 0 ? (
          <p
            data-testid="empty-state"
            className="rounded-md border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400"
          >
            {total === 0
              ? `No public repositories for "${account}".`
              : `No repos match "${search}".`}
          </p>
        ) : null}

        {status.kind === "ok" && pageItems.length > 0 ? (
          <>
            <ul
              data-testid="repo-list"
              className="grid grid-cols-1 gap-4 sm:grid-cols-2"
            >
              {pageItems.map((repo) => (
                <li key={repo.id}>
                  <RepoCard repo={repo} />
                </li>
              ))}
            </ul>
            <Pagination page={safePage} pageCount={pageCount} onChange={setPage} />
          </>
        ) : null}
      </section>
    </div>
  );
}
