# Implementation Plan — GitHub Repos Viewer

## Context

A take-home-style exercise: build a Next.js (App Router) page that lets a user enter any GitHub
user/organization, fetches that account's public repos, renders them as cards, filters them
client-side via a search box, and handles loading/error states. The output is statically exported
and auto-deployed to GitHub Pages via GitHub Actions; tested with Cypress.

The scaffold is fresh (`create-next-app`). Confirmed stack on disk:
- **Next.js 16.2.6** (not 14/15 — verify any examples against `node_modules/next/dist/docs/`)
- **React 19.2.4**
- **Tailwind v4** with the new `@import "tailwindcss"` syntax in `app/globals.css` and
  `@tailwindcss/postcss` plugin — no `tailwind.config.*` file needed
- **TypeScript 5**, ESLint 9, `next.config.ts` (currently empty)
- **No Cypress yet**; **no `.github/` workflows yet**

Goal: a small, polished app that demonstrates clean separation between
"fetch a different account" (network) and "filter the loaded results" (local), is shareable via URL,
degrades gracefully on rate-limit/404, and ships through CI.

---

## 1. Hard constraints

- Single page, App Router, TypeScript, Tailwind v4.
- **Two distinct inputs — do not conflate them:**
  - **Account input** (user/org to explore) → triggers a **new fetch** on submit.
  - **Search box** → filters the **already-fetched** repos by name client-side (no API call).
- Data for a given account fetched **once**; search filters the in-memory array.
- URL reflects the explored account as `?account=<user-or-org>` — shareable/bookmarkable; loading
  such a URL fetches that account directly on first paint.
- Output is a static export (`output: 'export'`) → no server at runtime.
- No new runtime dependencies beyond the scaffold. Cypress is a devDependency only.

### Security constraint (read first)

Because the site is a public static export:
- **Never** put a GitHub token in `NEXT_PUBLIC_*` or any build-time env var — it would be inlined
  into the public JS bundle.
- The optional token is a **runtime client-side input**: an optional text field the user pastes
  their own PAT into. Held in React state, sent as `Authorization: Bearer <token>`,
  **never persisted** (no `localStorage`), never committed.
- `.env.local` is for local dev convenience only and must be in `.gitignore` (already is).

---

## 2. Target file structure

```
app/
  page.tsx                # wraps the client view in <Suspense>
  RepoExplorer.tsx        # 'use client' — owns fetch + search + token state
  layout.tsx              # (existing scaffold — leave alone or trim Geist font if unused)
  globals.css             # (existing — Tailwind v4 @import)
  components/
    AccountInput.tsx      # user/org to explore; submits → fetch + URL update
    RepoCard.tsx          # presentational card
    SearchBar.tsx         # filters already-fetched repos (no fetch)
    TokenInput.tsx        # optional PAT field, collapsed by default
    states/
      Loading.tsx         # skeleton cards or spinner
      ErrorState.tsx      # friendly error + retry
  lib/
    github.ts             # fetchRepos(account, token?) → typed result
    types.ts              # Repo type
public/
  .nojekyll               # stop GitHub Pages running Jekyll on _next/
next.config.ts
cypress/
  e2e/repos.cy.ts
  fixtures/repos.json
cypress.config.ts
.github/workflows/deploy.yml
```

Decision: `RepoExplorer` (a Client Component) owns all interactive state; `page.tsx` (a Server
Component) wraps it in a `<Suspense>` boundary. The Suspense wrapper is **not optional** here —
any component calling `useSearchParams()` must be inside one or `next build` fails the static
export (confirmed in `node_modules/next/dist/docs/.../static-exports.md`). This is the single
most likely build-time failure in this project.

---

## 3. Feature requirements

1. **Account input + fetch** from `https://api.github.com/users/{account}/repos`.
   - Initial account: `?account=` query param if present; otherwise default to `HDRUK`.
     So `…/?account=vercel` loads Vercel directly on first paint.
   - Single text field works for users **and** orgs — GitHub's `/users/{account}/repos` resolves
     both.
   - Re-fetch triggered **on submit** (Enter or button), not on every keystroke — avoids one API
     call per character and the 60/hour unauthenticated limit.
   - Trim/validate; ignore empty submits.
   - On submit, update the URL via `router.replace('?account=' + value)` (from `next/navigation`)
     — no full reload. Use `replace` (not `push`) so history isn't stuffed with every lookup.
   - On a new account fetch: reset the search box, clear the previous error.
   - Request `per_page=100` and `sort=updated` for the most relevant repos first.

2. **Card** shows: `name` (linked to `html_url`), `description`, `language`, `stargazers_count`.
   - Extras (tasteful, signal judgement): forks count, relative last-updated date, an
     `archived` badge if present.

3. **No description** → muted placeholder ("No description provided"), never an empty gap.
   - Also guard `language === null` → show "—" or omit the language chip.

4. **Search input** filters cards by repo name in **real time**, case-insensitive,
   over the already-fetched array via `useMemo`. No network calls on keystroke.
   - Empty filtered result → friendly "No repos match '<term>'" message.

5. **Loading state** during the initial fetch (skeleton cards or spinner).

6. **Error state** — friendly, with a **Retry** button. Distinguish:
   - `404` → "Account '<account>' not found." (covers unknown users and orgs)
   - `403` with `X-RateLimit-Remaining: 0` → "GitHub API rate limit reached. Add a token to
     continue." (nudges toward the token field — likely to actually hit during testing)
   - network/other → generic "Something went wrong. Please try again."

7. **Optional token** (see security constraint): collapsed by default; when present, send
   `Authorization: Bearer <token>`, lifting the limit from 60 → 5,000 requests/hour.

---

## 4. Static export + GitHub Pages config

Edit `next.config.ts`:

```ts
import type { NextConfig } from "next";
const repo = "github-repos"; // the Pages sub-path
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },          // default loader needs a server
  basePath: process.env.NODE_ENV === "production" ? `/${repo}` : "",
  assetPrefix: process.env.NODE_ENV === "production" ? `/${repo}/` : "",
  trailingSlash: true,
};
export default nextConfig;
```

- Add `public/.nojekyll` so Pages doesn't strip the `_next/` directory.
- If deploying to a `<user>.github.io` root repo instead of a project sub-path, drop
  `basePath`/`assetPrefix`.
- **`useSearchParams` + static export:** the component reading `?account=` must be wrapped in a
  `<Suspense>` boundary (hence the `page.tsx` → `RepoExplorer` split). Without it, `next build`
  errors with *"useSearchParams() should be wrapped in a suspense boundary"* and the export
  fails. **Verify `next build` succeeds locally before relying on CI.**
- `next build` emits a static `out/` directory.

---

## 5. GitHub Actions — build + deploy to Pages

`.github/workflows/deploy.yml`:

```yaml
name: Deploy to GitHub Pages
on:
  push: { branches: ["main"] }
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: "pages"
  cancel-in-progress: false
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: "20", cache: "npm" }
      - run: npm ci
      - run: npm test           # Cypress — broken build never deploys
      - run: npx next build
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with: { path: ./out }
  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

One-time repo setting: **Settings → Pages → Source → "GitHub Actions"** (not "Deploy from a
branch"). No extra secret needed — the workflow's built-in `GITHUB_TOKEN` with `pages: write`
handles the deploy.

---

## 6. Cypress tests

Install as devDependency. Add scripts: `"test": "cypress run"`, `"cypress": "cypress open"`.

Strategy: **stub the GitHub API with `cy.intercept()`** so tests are deterministic and don't burn
the rate limit in CI. `cypress/fixtures/repos.json` should include edge cases: a repo with no
description, one with `language: null`, one with high stars.

Cover at minimum:
- On load, `HDRUK` repos are fetched (stub the default account) and a card renders per repo.
- **Visiting `?account=vercel` directly** fetches Vercel's endpoint on load (assert the
  intercepted URL).
- Submitting a new account triggers a **second** fetch to the new endpoint, updates the URL to
  `?account=<value>`, and re-renders cards. Assert that typing into the field does **not** fetch
  before submit.
- Cards show name/language/stars.
- The no-description repo shows the placeholder, not a blank.
- Typing in the **search box** filters cards in real time **without a new network request**
  (assert no further intercept after the load fetch).
- Search with no matches shows the empty-state message.
- Stubbed `403` rate-limit → friendly rate-limit error + retry button.
- Stubbed `404` → "account not found" error.

(Optional) one un-stubbed smoke test against the real API, tagged so CI can skip it.

---

## 7. Suggested build order (one commit per phase)

1. Add `next.config.ts` static-export config + `public/.nojekyll`.
2. `lib/types.ts` + `lib/github.ts` (typed fetch, error mapping including 404 / rate-limit).
3. `RepoExplorer` (reads `?account=`, defaults to `HDRUK`) + `page.tsx` `<Suspense>` wrapper;
   fetch + loading + error + render raw list. **Confirm `next build` succeeds.**
4. `AccountInput` (submit-triggered re-fetch + `router.replace` to `?account=`) + `RepoCard` +
   `SearchBar`; wire `useMemo` filter; empty-state.
5. `TokenInput` (optional, runtime, non-persisted).
6. Cypress setup + fixtures + the test cases above.
7. `deploy.yml` + enable Pages; verify the deployed URL.

Each phase = one logical commit, so git history reads as a sensible process.

---

## 8. Verification (end-to-end)

- `npm run dev` → app loads at `http://localhost:3000`, shows `HDRUK` repos.
  - Visit `http://localhost:3000/?account=vercel` → Vercel's repos load on first paint.
  - Enter a different account, submit → URL changes to `?account=…`, new cards render.
  - Type in the search box → cards filter live; network tab shows **no new request**.
  - Visit `?account=this-account-definitely-does-not-exist-xyz` → 404 friendly error + retry.
- `npx next build` → completes without the `useSearchParams` Suspense error; `out/` exists.
- `npm test` → Cypress passes locally.
- Push to `main` → workflow runs, deploys, the Pages URL serves the working app.

---

## 9. Acceptance checklist

- [ ] Loads `HDRUK` repos on first paint; loading UI shows during fetch.
- [ ] Entering a different user/org and submitting fetches and renders that account's repos.
- [ ] Submitting an account updates the URL to `?account=<value>` with no page reload.
- [ ] Loading `?account=<value>` directly fetches that account on first paint (shareable).
- [ ] Cards show name/description/language/stars + chosen extras; no-description handled.
- [ ] Search filters in real time, client-side only (no fetch on keystroke).
- [ ] 404 / rate-limit / generic errors each show a friendly message; retry works.
- [ ] Optional token lifts the limit and is never persisted or bundled.
- [ ] `npm test` (Cypress) passes locally and in CI.
- [ ] Pushing to `main` deploys a working site to the Pages URL.

---

## 10. Stack notes — Next 16 + React 19 + Tailwind v4 specifics

- **Tailwind v4**: the scaffold already uses `@import "tailwindcss"` in `globals.css` and the
  `@tailwindcss/postcss` plugin. No `tailwind.config.*` is needed. Use utility classes directly;
  if custom theme tokens are added, extend `@theme inline { … }` in `globals.css`.
- **Next 16**: dynamic route `params` are now Promises (must be awaited). This project has no
  dynamic routes, so it doesn't matter here — but worth knowing for future additions.
- **`useSearchParams` import** is still `next/navigation` (unchanged).
- Before writing any non-trivial Next API call, follow the project's AGENTS.md guidance and
  consult `node_modules/next/dist/docs/` rather than relying on training-data assumptions.

## 11. Critical files to be modified / created

- `next.config.ts` — modified (add `output: 'export'` + Pages config)
- `app/page.tsx` — rewritten (Suspense boundary + render `RepoExplorer`)
- `app/RepoExplorer.tsx` — new
- `app/components/{AccountInput,RepoCard,SearchBar,TokenInput}.tsx` — new
- `app/components/states/{Loading,ErrorState}.tsx` — new
- `app/lib/{github,types}.ts` — new
- `public/.nojekyll` — new
- `cypress.config.ts`, `cypress/e2e/repos.cy.ts`, `cypress/fixtures/repos.json` — new
- `.github/workflows/deploy.yml` — new
- `package.json` — add `cypress` devDep + `test`/`cypress` scripts
