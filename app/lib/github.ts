import type { FetchProgress, FetchReposResult, Repo } from "./types";

const GITHUB_API = "https://api.github.com";
const PER_PAGE = 100;

type PageOk = { ok: true; repos: Repo[]; totalPages?: number };
type PageErr = { ok: false; result: Extract<FetchReposResult, { ok: false }> };
type PageResult = PageOk | PageErr;

function parseLastPage(linkHeader: string | null): number | undefined {
  if (!linkHeader) return undefined;
  const match = linkHeader.match(/<([^>]+)>;\s*rel="last"/);
  if (!match) return undefined;
  try {
    const url = new URL(match[1]);
    const p = url.searchParams.get("page");
    return p ? parseInt(p, 10) : undefined;
  } catch {
    return undefined;
  }
}

async function fetchPage(
  account: string,
  page: number,
  token: string | undefined,
  signal: AbortSignal | undefined,
): Promise<PageResult> {
  const url = `${GITHUB_API}/users/${encodeURIComponent(account)}/repos?per_page=${PER_PAGE}&sort=pushed&page=${page}`;
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(url, { headers, signal });
  } catch (err) {
    if ((err as { name?: string }).name === "AbortError") {
      return { ok: false, result: { ok: false, kind: "network", message: "Request aborted." } };
    }
    return {
      ok: false,
      result: { ok: false, kind: "network", message: "Network error. Check your connection." },
    };
  }

  if (res.ok) {
    const repos = (await res.json()) as Repo[];
    const totalPages = parseLastPage(res.headers.get("Link"));
    return { ok: true, repos, totalPages };
  }

  if (res.status === 404) {
    return {
      ok: false,
      result: { ok: false, kind: "not_found", message: `Account "${account}" not found.` },
    };
  }

  if (res.status === 403 && res.headers.get("X-RateLimit-Remaining") === "0") {
    return {
      ok: false,
      result: {
        ok: false,
        kind: "rate_limited",
        message: "GitHub API rate limit reached. Add a token to continue.",
      },
    };
  }

  return {
    ok: false,
    result: {
      ok: false,
      kind: "unknown",
      message: `Something went wrong (HTTP ${res.status}). Please try again.`,
    },
  };
}

export type FetchReposOptions = {
  token?: string;
  signal?: AbortSignal;
  onProgress?: (progress: FetchProgress) => void;
};

export async function fetchRepos(
  account: string,
  options: FetchReposOptions = {},
): Promise<FetchReposResult> {
  const { token, signal, onProgress } = options;
  const all: Repo[] = [];
  let page = 1;
  let totalPages: number | undefined;

  while (true) {
    if (signal?.aborted) {
      return { ok: false, kind: "network", message: "Request aborted." };
    }
    const result = await fetchPage(account, page, token, signal);
    if (!result.ok) return result.result;

    all.push(...result.repos);
    if (page === 1 && result.totalPages !== undefined) {
      totalPages = result.totalPages;
    }
    onProgress?.({ fetched: all.length, pagesDone: page, totalPages });

    if (result.repos.length < PER_PAGE) break;
    page += 1;
  }

  return { ok: true, repos: all };
}
