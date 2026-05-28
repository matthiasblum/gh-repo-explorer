# GitHub Repos Explorer

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app) allowing to explore the public repositories of any GitHub user or organization. Type an account, browse its repos as cards, and filter them by name in real time. The current account is reflected in the URL (`?account=<name>`) so any view can be shared or bookmarked.

The app is a static export deployed to GitHub Pages, there is no backend.

## What it does

- Fetches public repos for a GitHub user or organization from the public GitHub API. The default account is `google`.
- Lets you type any account to explore. The current account lives in the URL as `?account=<name>`, so visiting `…/?account=vercel` loads Vercel's repos directly.
- Shows each repo as a card: name, description, primary language, star count, plus a few extra details worth surfacing (forks, last updated, archived/topic badges). Repos with no description are handled gracefully.
- A search box filters the cards by repo name in real time, purely on the already-fetched data, with no extra API calls and no page reloads. (Typing an account triggers a fetch; searching does not).
- Handles loading and error states, with a friendly message if the fetch fails (unknown account, rate limit, or network error).
- Provides an optional token field where you can paste your own GitHub token to lift the API rate limit (5,000 requests/hour instead of 60). The token is kept in memory only. Tt is never persisted, committed, or baked into the build.

## Getting started

Install dependencies and run the development server:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Using a GitHub token (optional)

The public GitHub API is rate-limited to 60 requests/hour for unauthenticated requests. If you hit the limit, paste a [personal access token](https://github.com/settings/tokens) (no scopes required for public data) into the optional token field in the UI. It is held in component state only and sent as an `Authorization` header. It is never stored or logged.

## Build

Produce a static export:

```bash
npm run build
```

This emits a static site to the `out/` directory, ready for any static host.

## Test

End-to-end tests are written with [Cypress](https://www.cypress.io). The GitHub API is stubbed in tests so they are deterministic and do not consume the rate limit.

```bash
npm test          # run the Cypress suite headlessly
npm run cypress   # open the interactive Cypress runner
```

## How this project was built

This project was built with [Claude Code](https://www.anthropic.com/claude-code) using a deliberately lightweight, plan-first workflow:

1. A short brief in plan mode. Rather than handing the agent a fully specified design, I gave it a concise prompt describing *what* the app should do and the constraints that matter (user/org input, URL-shareable account, real-time client-side search, graceful handling of missing data, loading/error states, optional token, Cypress tests, and GitHub Pages deployment) and asked it to think through the rest.
2. Claude generated the plan. In plan mode, Claude produced the technical plan: the component structure, the distinction between fetching (on account change) and filtering (client-side only), the static-export consequences (the token can't be a build secret; `useSearchParams` needs a Suspense boundary), and the error-handling strategy. I reviewed and approved the plan before any code was written.
3. Claude implemented it. Once the plan was agreed, Claude implemented the project phase by phase, committing in logical steps.

The model used was Claude Opus 4.7 at the xHigh reasoning setting.

### Input prompt


```md
Build a Next.js app (App Router, TypeScript, Tailwind) that explores a GitHub
account's public repositories. Plan it first, then we'll implement.

What it does:
- Fetches public repos for a GitHub user OR org from the public GitHub API.
- Lets the user type any account to explore. Default is "HDRUK". The current
  account should live in the URL as ?account=<name> so a view is shareable.
- Shows each repo as a card: name, description, primary language, star count,
  plus any extra details you think are worth surfacing. Handle missing
  descriptions gracefully.
- A search box filters the cards by repo name in real time — purely on the
  already-fetched data, no extra API calls, no reloads.
- Proper loading and error states, with a friendly message if the fetch fails.
- An optional field where I can paste my own GitHub token to avoid the API
  rate limit. It must never be committed or baked into the build.

Also:
- Tests with Cypress.
- A GitHub Action that builds and deploys to GitHub Pages.

Keep dependencies minimal. Think about the difference between "type an account"
(needs a fetch) and "search" (no fetch), and about anything that gets tricky
because GitHub Pages serves a static site with no backend. Walk me through your
plan before writing code.
```

## Known limitations

A few rough edges in the current implementation, found while reviewing the generated code:

- Repos were fetched from the GitHub API with `sort=updated`, including watches and forks, not just commits. As a result, a repo archived years ago can appear above genuinely active ones.
- Removing the token re-fetches everything. Clearing the token field triggers a full re-fetch of the repos, rather than simply continuing with the data already in memory.
- Sort ties are non-deterministic. When two repos share the same sort value, their relative order isn't stable between fetches.
- The token is sent without validation. A pasted token goes straight onto the request with no checks. Whitespace or a malformed PAT produces an `Authorization: Bearer ` header, and GitHub responds `401`.
