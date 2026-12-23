# Hermes Router — web console (`hermes-web`)

The Vue 3 console for [Hermes Router](https://github.com/lioisme/hermes-router),
the self-hosted OpenAI-compatible AI gateway. It is built with Vite, Vue 3,
Tailwind CSS and shadcn-vue.

The gateway binary embeds a build of this repository, so the usual deployment is
still a single binary. The same build can also be hosted on any static host and
pointed at a gateway through a configured API base.

## How it fits together

- `hermes-router` pins this repository in `.github/hermes-web-revision` and
  embeds `dist/` at compile time (`rust-embed`). The embedded copy needs no API
  base: it is served from the gateway's own origin.
- `package.json` → `version` equals the gateway's released version
  (`[workspace.package].version` in the gateway's root `Cargo.toml`). The
  gateway's CI checks the two against each other at the pinned revision.
- `dist/seo-manifest.json` and the `*.snapshot.html` prerender files are
  consumed by the gateway's document routes. Keep them in the build output.
- Several unit tests read sibling checkouts (`../hermes-core` and
  `../hermes-router`) to compare declared catalogs. Set `HERMES_CORE_DIR` or
  `HERMES_ROUTER_DIR` when the repositories are checked out elsewhere.

## Develop

```bash
npm ci
npm run dev
```

The dev server listens on `127.0.0.1:5173` and proxies API paths to a gateway
at `HERMES_ROUTER_API_TARGET` (default `http://127.0.0.1:2017`). The gateway
sends no CORS headers, so the proxy is required for local development.

## Check and build

```bash
npm run check        # typecheck + lint + unit tests with coverage + asset ledgers + contract gates
npm run build        # vue-tsc -b && vite build
npm run check:dist   # chunk budget against dist/
npm run prerender    # static snapshots of the public pages (needs Chromium)
npm run test:e2e     # Playwright journeys against a real gateway booted by hermes-router's harness
```

## API base

The console resolves its gateway address in this order:

1. the address saved in the console (Settings → Connection);
2. `VITE_API_BASE_URL`, read at build time;
3. the page's own origin (the embedded deployment).

`VITE_BASE_PATH` sets the base path when the site is served under a sub-path
(for example a GitHub Pages project site).

## Deploy

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for Netlify, Vercel, GitHub Pages,
Cloudflare Pages and Cloudflare Workers. Every platform injects
`VITE_API_BASE_URL` as a build-time variable or secret.

## License

AGPL-3.0-only. Asset attribution lives in `NOTICE` and next to the assets.
