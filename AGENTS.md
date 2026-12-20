# AGENTS.md — Hermes Router web console (`hermes-web`)

This repository is the web console of [Hermes Router](https://github.com/lioisme/hermes-router). The gateway embeds a build of it and pins the embedded revision in its own `.github/hermes-web-revision`. It contains no gateway code and must not modify `hermes-router` or `hermes-core`.

## Stack (single choice per layer)

Vite, Vue 3, Tailwind CSS, shadcn-vue (`components.json`, reka-ui underneath), Pinia, vue-router, vue-i18n, TanStack Vue Query, axios. Do not add a second component library or a second icon library for general UI icons; brand icon pools under `src/assets/` are data, not a UI library. Vertical libraries (charts, markdown, QR) are allowed when shadcn-vue has no equivalent.

## Commands

```bash
npm ci
npm run dev          # Vite dev server; proxies to HERMES_ROUTER_API_TARGET (default http://127.0.0.1:2017)
npm run check        # typecheck + lint + unit tests with coverage + asset ledgers + contract gates
npm run build        # vue-tsc -b && vite build
npm run check:dist   # chunk budget against dist/
npm run prerender    # static snapshots of the public pages (needs Chromium)
npm run test:e2e     # Playwright journeys; boots a real gateway through ../hermes-router
```

`npm run check` is what CI runs. A red gate is a finding, not an obstacle: find whether it is a measurement error, a moved carrier, or a real defect. Never lower a threshold, delete a test or invent a baseline to make a gate green.

## Repository layout

- `src/` — application code (`api/`, `components/`, `pages/`, `locales/`, `lib/`, `router/`, `stores/`).
- `e2e/` — Playwright journeys and `playwright.config.ts`. The bootstrap that starts a gateway, a mock upstream and seed data lives in `hermes-router/scripts/validation/` and runs these journeys.
- `scripts/` — asset pipelines (`favicon.mjs`, `sprite.mjs`, `prerender.mjs`, `lobe_assets.mjs`, `make_icons.mjs`) and `scripts/validation/` contract gates. `scripts/run_gates.mjs` runs all frontend gates.
- `public/` — static assets copied byte-for-byte into `dist/`.
- `docs/` — public documentation (English).

## Build-time contract with the gateway

- `dist/seo-manifest.json` (route registry with five-language titles) and `*.snapshot.html` are read by the gateway's document routes.
- `package.json` → `version` must equal the gateway's released version.
- `src/lib/storage.ts` is the single source of storage keys; the e2e bootstrap in `hermes-router` reads the access and refresh keys from it.

## Conventions

- Public documentation and user-facing strings of the `en` locale are English; code comments are Chinese and explain the why. Every user string exists in all five locales (`zh`, `en`, `ja`, `ko`, `pt`).
- Follow the gateway's `docs/TERMS.md`: provider, credential, upstream model, platform model, routing rule, API key, wallet, top-up, payment order, redeem code.
- API calls go through `src/api/http.ts` (one axios instance) or `authorizedFetch`; never call `fetch`/`axios` directly elsewhere, so the API base and token refresh stay single-sourced. The gateway address itself lives in `src/lib/apiBase.ts` (the only other bare `fetch` users are its `probeGateway` and `probeLine` in `src/lib/domain/probe.ts`: anonymous, header-free).
- Do not put private repository names, baseline-source project names or secrets in source, docs, commits or logs.

## Git and commits

- Commit identity is the owner's and nobody else's: `user.name` must be `lioisme` and `user.email` `lioisme@users.noreply.github.com` (global Git config). Never pass `-c user.name`/`-c user.email` or `--author`, never set `GIT_AUTHOR_*`/`GIT_COMMITTER_*`, never write repository-level identity config. If `git config user.email` is not the owner's, stop and ask.
- Enable the hooks once per clone: `git config core.hooksPath .githooks`. `.githooks/commit-msg` rejects any commit whose author or committer is not the owner; the CI `identity` job rejects the same on every push.
- Work on `dev`. `main` receives merges from `dev` only after the `dev` CI run is fully green and only when the owner asks for the merge. Nobody commits to or pushes `main` directly.
- `package.json` → `version` changes only in a release commit the owner asked for (`chore(release): vX.Y.Z`), together with the gateway.
- Stage files by name; do not use `git add -A`.
- Do not bypass hooks with `--no-verify`, rewrite pushed history with `--force`, or run `git reset --hard`.
- Pushing is an outward-facing action: push `dev` only when the task calls for it; never push `main` or a tag without the owner's explicit instruction.
