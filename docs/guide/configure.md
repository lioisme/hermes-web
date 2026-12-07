---
title: Configuration
description: Configuration precedence, CLI flags, non-secret environment variables, the data directory, health endpoints and the settings that live in the console.
---

# Configuration

Hermes Router reads configuration in one order:

**CLI arguments > environment variables > config file (`--config`) > defaults.**

The config file is JSON with optional `jwt_secret` and `channel_secret` keys; environment variables override it. A missing config file is not an error. Most operational settings can also be changed at runtime in the console; those live in the database and take effect without a restart where the implementation allows it.

## CLI

| Flag | Meaning |
|---|---|
| `--db <path>` | SQLite database path. Default: `hermes-router.db` in the working directory. |
| `--config <path>` | Optional config file. |
| `--bind <addr>` | Listen address. Default: `0.0.0.0`. |
| `--port <port>` | Listen port. Default: `2017`. |
| `--public-base-url <url>` | Public origin used for links and callbacks. Empty means derive from the request host. |
| `--trusted-proxy <cidr>` | Trusted reverse-proxy CIDR. Repeatable; each flag appends. Loopback is always trusted. |
| `migrate` | Offline schema migration subcommand. |

```bash
./hermes-router --db /data/hermes-router.db --bind 127.0.0.1 --port 2017
./hermes-router migrate --db /data/hermes-router.db
```

## Environment variables

These are the keys that matter for a normal deployment. The complete list, with comments, is in the repository’s `.env.example`.

| Variable | Default | Notes |
|---|---|---|
| `DATABASE_URL` | `hermes-router.db` | SQLite file path. |
| `BIND_ADDR` | `0.0.0.0` | Listen address. |
| `PORT` | `2017` | Listen port. |
| `HERMES_ROUTER_ENV` | `dev` | `production` sets `Secure` cookies and enables the data-fork guard; logging is configured separately. |
| `HERMES_ROUTER_DEPLOYMENT_ROLE` | `standalone` | `standalone`, `staging` or `test-replica`; `/ready` exposes it. |
| `HERMES_ROUTER_PUBLIC_BASE_URL` | empty | External origin; invalid values fail at startup. |
| `HERMES_ROUTER_TRUSTED_PROXIES` | empty | Comma-separated CIDRs. |
| `HERMES_ROUTER_CHANNEL_SECRET` | auto | Master key for upstream credentials, payment and mail ciphertext. Empty: generate `hermes-router.secret`. |
| `JWT_SECRET` | auto | HS256 signing key. Empty: generate `hermes-router.jwt-secret`. |
| `JWT_SECRET_OLD` | empty | Previous JWT key accepted for access tokens during rotation; refresh tokens must use the current key. |
| `DB_MAX_CONNECTIONS` | `8` | SQLite connection pool. |
| `HERMES_ROUTER_DB_BUSY_TIMEOUT_MS` | `10000` | Wait for the single writer. |
| `HERMES_ROUTER_METRICS_TOKEN` | empty | Bearer token for remote `/metrics`; empty means loopback only. |
| `HERMES_ROUTER_LOG_FORMAT` | text | `json` for structured logs. |
| `HERMES_ROUTER_LOG_DIR` | empty | Daily-rotated log directory; empty means stdout only. |
| `STATIC_DIR` | empty | Serve the console from a filesystem directory instead of the embedded copy. |
| `RUST_LOG` | `info` | Tracing filter. |
| `MIMALLOC_PURGE_DELAY` | — | `0` returns memory promptly; useful for predictable RSS. |

::: danger Secrets stay in the data directory
`HERMES_ROUTER_CHANNEL_SECRET` and `JWT_SECRET` are not recoverable from the database. Back up `hermes-router.secret` and `hermes-router.jwt-secret` together with the database. A restore without the master key leaves upstream credentials undecryptable.
:::

## Precedence example

```bash
# environment says 2018; CLI says 2019.
PORT=2018 ./hermes-router --port 2019
# listens on 2019
```

## Data directory

| File | Purpose |
|---|---|
| `hermes-router.db` | SQLite database (WAL mode). |
| `hermes-router.db-wal`, `-shm` | WAL and shared-memory files. |
| `hermes-router.secret` | Master key for credential, payment and mail ciphertext. |
| `hermes-router.jwt-secret` | JWT signing key. |
| `hermes-router.installed` | Installation marker; keeps first-boot initialization idempotent. |
| `{db}.lock` | Single-instance file lease. |
| `{db}.pending-restore` | Uploaded database waiting for a restart. |

Do not treat this directory as a cache. Deleting it removes the installation, the users, the ledger and the ability to decrypt credentials.

## Health and observability

| Endpoint | Auth | Meaning |
|---|---|---|
| `GET /health` | none | Liveness; always returns 200 and reports version, deployment role and the active provider count (`-1` if the count query fails). |
| `GET /ready` | none | Real database round-trip; `503` when the database is unavailable or busy. Also reports master-secret degradation. |
| `GET /metrics` | loopback or token | Prometheus text format. |
| `GET /api/v1/public/config` | none | Public feature switches. |

Readiness is the endpoint to put in a container or load-balancer check. Liveness stays 200 even when its provider-count query fails, so a database hiccup does not restart a process that can recover.

## Settings that live in the console

Runtime settings are stored in the database and edited in **System settings**. Examples: registration switches, username policy, `max_api_keys_per_user`, `models_public`, protocol conversion, payment and withdrawal switches, price/catalog sync intervals and trusted proxy CIDRs. Metrics exposure is process-level (`HERMES_ROUTER_METRICS_TOKEN`), not a console setting.

The console is the source of truth for these values; environment variables are bootstrap and process-level settings. When a setting is changed in the console, do not also pin a conflicting environment variable and expect the environment to win — the process-level value is read at startup, while the runtime setting is read per request.

## Next

- [Connect a client](./clients.md) — base URLs and headers for each SDK.
- [Operate and monitor](./operate.md) — backups, migrations and the monitoring checklist.
