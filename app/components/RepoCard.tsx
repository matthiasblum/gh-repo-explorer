import type { Repo } from "../lib/types";

type Props = { repo: Repo };

const RELATIVE = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const UNITS: Array<[Intl.RelativeTimeFormatUnit, number]> = [
  ["year", 60 * 60 * 24 * 365],
  ["month", 60 * 60 * 24 * 30],
  ["week", 60 * 60 * 24 * 7],
  ["day", 60 * 60 * 24],
  ["hour", 60 * 60],
  ["minute", 60],
];

function formatRelative(iso: string): string {
  const diffSec = (Date.parse(iso) - Date.now()) / 1000;
  for (const [unit, secs] of UNITS) {
    if (Math.abs(diffSec) >= secs) {
      return RELATIVE.format(Math.round(diffSec / secs), unit);
    }
  }
  return RELATIVE.format(Math.round(diffSec), "second");
}

export function RepoCard({ repo }: Props) {
  return (
    <article
      data-testid="repo-card"
      data-repo-name={repo.name}
      className="flex flex-col rounded-lg border border-zinc-200 bg-white p-4 shadow-sm transition hover:border-zinc-300 hover:shadow dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-zinc-700"
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-base font-semibold">
          <a
            href={repo.html_url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-700 hover:underline dark:text-blue-400"
          >
            {repo.name}
          </a>
        </h3>
        {repo.archived ? (
          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-900 dark:text-amber-200">
            archived
          </span>
        ) : null}
      </div>

      <p
        data-testid="repo-description"
        className={`mt-1 text-sm ${
          repo.description
            ? "text-zinc-700 dark:text-zinc-300"
            : "italic text-zinc-400 dark:text-zinc-500"
        }`}
      >
        {repo.description ?? "No description provided"}
      </p>

      <dl className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-600 dark:text-zinc-400">
        {repo.language ? (
          <div className="flex items-center gap-1" data-testid="repo-language">
            <dt className="sr-only">Language</dt>
            <dd>{repo.language}</dd>
          </div>
        ) : null}
        <div className="flex items-center gap-1" data-testid="repo-stars">
          <dt className="sr-only">Stars</dt>
          <dd>★ {repo.stargazers_count.toLocaleString()}</dd>
        </div>
        <div className="flex items-center gap-1">
          <dt className="sr-only">Forks</dt>
          <dd>⑂ {repo.forks_count.toLocaleString()}</dd>
        </div>
        <div className="flex items-center gap-1" data-testid="repo-pushed">
          <dt className="sr-only">Last push</dt>
          <dd
            title={repo.pushed_at ?? repo.updated_at}
          >
            pushed {formatRelative(repo.pushed_at ?? repo.updated_at)}
          </dd>
        </div>
      </dl>
    </article>
  );
}
