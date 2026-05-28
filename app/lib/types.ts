export type Repo = {
  id: number;
  name: string;
  full_name: string;
  html_url: string;
  description: string | null;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  updated_at: string;
  pushed_at: string | null;
  archived: boolean;
};

export type FetchErrorKind = "not_found" | "rate_limited" | "network" | "unknown";

export type FetchReposResult =
  | { ok: true; repos: Repo[] }
  | { ok: false; kind: FetchErrorKind; message: string };

export type FetchProgress = {
  fetched: number;
  pagesDone: number;
  totalPages?: number;
};

export type SortField = "pushed" | "name" | "stars" | "forks";
export type SortDirection = "asc" | "desc";
export type SortKey = `${SortField}:${SortDirection}`;
