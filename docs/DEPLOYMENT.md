# Deploying the console on a static host

The gateway binary embeds the console and serves it from its own origin. That is
the default form and needs nothing from this document. Use a static host when the
console must live on another origin (a CDN, a PaaS, a separate domain).

## 1. Gateway side

Run `hermes-router migrate` before the first start and after schema upgrades,
with the server stopped and the same database selected. For a separate console,
set these gateway variables independently:

```dotenv
HERMES_ROUTER_PUBLIC_BASE_URL=https://gateway.example.com
HERMES_ROUTER_CONSOLE_BASE_URL=https://console.example.com
HERMES_ROUTER_CORS_ALLOWED_ORIGINS=https://console.example.com,https://ops.example.com
```

- The public base identifies the gateway, including server-side payment notifications.
- The console base (`--console-base-url`) is the single browser return destination
  for OAuth and payment flows. It falls back to the public base or request host.
  Setting it does **not** authorize cross-origin requests.
- CORS is off by default. List each trusted console origin exactly (scheme, host,
  optional port; no paths, trailing slashes or wildcards). Preflight max-age is
  **600 seconds**. The gateway permits GET, POST, PUT, PATCH, DELETE and OPTIONS
  with `Authorization`, `Content-Type` and `Accept-Language`; the development
  gateway also permits `Idempotency-Key`. No cross-site cookies are required.
  A preview hostname needs its own entry. An HTTPS page needs an HTTPS gateway.
- To disable the gateway's document routes, set `HERMES_ROUTER_WEBUI_ENABLED=false`.
  This is optional; it does not change CORS or the API paths.

## 2. Console side: the API base

Leave `VITE_API_BASE_URL` unset for the embedded build (same origin). For a
static deployment, **0.0.4** accepts one gateway origin. Build separately for
that host; never put secrets in a `VITE_` variable. Values appear in the bundle.

**Development branch only** — specify one or more HTTP(S) origins in preference
order, separated by commas. No paths (not even `/api/v1`), query strings,
fragments or credentials. For example:

```bash
VITE_API_BASE_URL=https://gateway.example.com,https://alternate.example.com npm run build
```

Only list trusted entry points to the **same deployment**: any candidate may
receive login data and JWTs. Do not mix tenants, staging and production, or
start multiple gateways on one SQLite file. Users cannot edit the address or
override it with a saved browser setting. To change the list, rebuild and
republish the console.

An embedded same-origin build skips probing. Otherwise the first requests
share one ordered check of `GET /ready` (anonymous, no redirects, five seconds
per origin). Only a successful JSON response with `ready: true` qualifies.
Neither a static host's HTML fallback nor `/health` (liveness) is enough. If
none qualify, the request fails before sending credentials; the next request
can try again. Configure direct HTTPS endpoints, not redirectors.

After a network error, timeout, HTTP 5xx or unexpected HTML success page, the
console checks the other origins in order. Only GET and HEAD can retry once
on a different origin. HTTP 4xx does not switch origins. The existing 401
session refresh is separate from failover. A switch never replays writes,
token refreshes, inference requests or streams already in progress. Verify
the outcome before manually repeating a write.

Route account/admin traffic to `/api/v1` and `/api/v1/admin`, not the inference
prefixes `/v1` and `/v1beta`. Forward `Authorization` and disable proxy buffering
for [list notification streams](WEBUI.md#list-notifications-development).

`VITE_BASE_PATH` sets the console mount path (for example `/project/` on
GitHub Pages). Invitation links include this prefix; gateway routes such as
`/ready` and `/api/v1` still start at the gateway root.

## 3. Platforms

Inject `VITE_API_BASE_URL` at build time as described above. A CI secret can
hide it from build logs but not from browsers.

### Netlify

- `netlify.toml` fixes the build command (`npm run build`), the publish
  directory (`dist`) and Node 22.
- Site configuration → Environment variables → add `VITE_API_BASE_URL`.
- `public/_redirects` provides the SPA fallback and `public/_headers` the basic
  security headers.

### Vercel

- `vercel.json` selects the Vite framework preset with `dist` as the output
  directory and rewrites unknown paths to `index.html`.
- Project Settings → Environment Variables → add `VITE_API_BASE_URL`; mark it as
  sensitive if it should stay hidden in logs.

### GitHub Pages

- Repository Settings → Pages → Source: **GitHub Actions**.
- Repository Settings → Secrets and variables → Actions → add a variable (or a
  secret) named `VITE_API_BASE_URL`.
- `VITE_BASE_PATH` defaults to `/hermes-web/` (a project site). Set the variable
  to `/` for a user or organization site.
- Run the **Publish to GitHub Pages** workflow by hand. Publishing is an outward
  action, so it is never triggered by a push.

### Cloudflare Pages

- Create the project from the Git repository with framework preset **None**,
  build command `npm run build` and output directory `dist`.
- Settings → Environment variables → add `VITE_API_BASE_URL`.

### Cloudflare Workers

- `wrangler.jsonc` declares the static assets: directory `dist`, SPA fallback.
- Build with the variable in the environment, then deploy without adding Wrangler
  as a dependency:

  ```bash
  VITE_API_BASE_URL=https://gateway.example.com npm run build
  npx wrangler@4 deploy
  ```

- With Workers Builds, add `VITE_API_BASE_URL` under Build → Variables and
  secrets; it is available to the build command.

## 4. What the hosted form does not have

- The gateway's per-request CSP nonce. Static hosts send the headers from
  `_headers` (Netlify, Cloudflare) or `vercel.json`; other platforms send their
  defaults.
- The runtime endpoints `/manifest.webmanifest`, `/robots.txt` and `/sitemap.xml`.
  The site icon falls back to the one shipped in `dist/`.
- Prerendered documents with brand metadata: the host serves `index.html` and
  the page fills its title at runtime.
