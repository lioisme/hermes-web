# Deploying the console on a static host

The gateway binary embeds the console and serves it from its own origin. That is
the default form and needs nothing from this document. Use a static host when the
console must live on another origin (a CDN, a PaaS, a separate domain).

## 1. Gateway side

Set the console origin on the gateway:

```bash
HERMES_ROUTER_CONSOLE_BASE_URL=https://console.example.com
# or: hermes-router --console-base-url https://console.example.com
```

With it set, the gateway:

- answers cross-origin requests from exactly that origin (CORS): every method the
  console uses, plus the `Authorization`, `Content-Type` and `Accept-Language`
  headers; preflight responses are cached by the browser for eight hours;
- returns the browser to that origin after a third-party sign-in instead of its
  own `/auth` page.

Leave it unset when the console is embedded: no CORS headers are sent, as before.

Constraints:

- One console origin per gateway. Preview deployments get a different URL per
  build and are not covered; test previews locally, or point them at a gateway
  whose console origin matches the preview URL.
- A console served over HTTPS needs an HTTPS gateway; browsers block mixed
  content.

## 2. Console side: the API base

The console resolves its gateway address in this order:

1. the address saved in the console (Settings → connection card);
2. `VITE_API_BASE_URL`, read at build time;
3. the page's own origin (the embedded deployment).

The address is an origin only: scheme, host and optional port, without a path.
The build fails on anything else, so a mistyped value never ships.

When the gateway cannot be reached at startup and the console is not embedded,
the connection dialog opens by itself; it is also the only way to correct a wrong
address before signing in.

`VITE_BASE_PATH` sets the base path for hosts that serve the site under a
sub-path (a GitHub Pages project site).

## 3. Platforms

Every platform injects `VITE_API_BASE_URL` as a build-time variable or secret.
The value is the gateway origin from section 1.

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
