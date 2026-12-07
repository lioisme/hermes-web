---
title: Operate & monitor
description: Health and readiness endpoints, Prometheus metrics, structured logs, backup and restore, offline schema migration, and the single-instance operating model.
---

# Operate & monitor

Hermes Router is designed to be operated like a small server: one process, one data directory, one database writer. This page is the checklist.

## Health

| Endpoint | What it proves |
|---|---|
| `GET /health` | The process is alive and serving. It always returns 200; its provider-count query may return `-1` when the database is unavailable. |
| `GET /ready` | A real database round-trip. `503` when the database is unavailable or busy. Also reports `master_secret_source`, `master_secret_degraded`, mail/OAuth decrypt skips and the active provider count. |
| `GET /metrics` | Prometheus text format. Loopback by default; remote access requires a token. |

Use `/ready` for container and load-balancer checks. Use `/health` only for “is the process up?” alerts; its status stays 200 even when the count query fails.

```bash
curl -fsS http://127.0.0.1:2017/ready
curl -fsS http://127.0.0.1:2017/metrics
```

If `/ready` reports `master_secret_degraded: true`, stop and fix the master key before serving traffic. Upstream credentials encrypted with the missing key cannot be decrypted.

## Logs

- Every response carries an `x-request-id`; use it to correlate usage rows and admin records. General request logs are not guaranteed to include it.
- `HERMES_ROUTER_LOG_FORMAT=json` emits JSON lines.
- `HERMES_ROUTER_LOG_DIR` switches logging to daily-rotated files instead of stdout; files older than 14 days are pruned.
- `RUST_LOG=info` is the default filter. Raise it only for a bounded investigation; debug logs can include request metadata.

Logs are not a billing record. The ledger is.

## Backups

There are two correct ways to back up, and one incorrect one.

### 1. Application backup (running instance)

`POST /api/v1/admin/backup` with an admin JWT returns a consistent SQLite snapshot. It checkpoints the WAL and vacuums into a new file. This is the easiest way to get a database copy without stopping the service.

It does **not** include `hermes-router.secret` or `hermes-router.jwt-secret`.

### 2. Full data-directory copy (recommended before upgrades)

```bash
# stop the service first
cp -a /data /data.bak-$(date +%F)
```

This includes the database and both key files. Store the backup somewhere that is not the data volume.

### 3. Incorrect: copying only the database file from a live volume

A raw file copy without a checkpoint can miss WAL pages, and a database without the master key cannot decrypt credentials. Avoid it.

## Restore

`POST /api/v1/admin/restore` accepts a SQLite byte stream (maximum 512 MB) and validates:

- SQLite magic and `integrity_check`
- schema generation exactly equal to the running binary
- the presence of `users`, `channels` and `call_logs`

It writes a pending-restore marker and returns `pending_restart`; the next process start atomically takes over, keeping the previous database as a `.bak-*` file.

Restore only accepts a Hermes backup of the same schema generation. It is not a NewAPI/one-api import path.

## Offline schema migration

```bash
# stop the service
./hermes-router migrate --db /data/hermes-router.db
```

- A missing database is initialized from the baseline.
- An existing database is checked against the baseline object-by-object.
- Missing, changed or extra objects are printed and the command exits non-zero. A legacy generation is repaired before the check; after a failed check no further changes are applied.
- On parity, it writes the new `user_version` and seals the installation.
- A schema generation advance also rebuilds rollups.

There is no runtime auto-migration. Starting a binary against an older generation fails closed.

## Single-instance model

- SQLite WAL has one writer. A `{db}.lock` lease is taken before write paths.
- A second process pointing at the same database fails fast. Do not run a gateway and a maintenance script against the same file at the same time.
- Kubernetes examples use `replicas: 1` and a `ReadWriteOnce` volume for this reason.
- Multi-node operation is not supported. Do not put two replicas behind a load balancer.

## Monitoring checklist

| Signal | Why |
|---|---|
| `/ready` status | Database reachability and master-key health. |
| `provider_instances_active_total` | Zero means no upstream is configured or every provider is inactive. |
| Inference error rate by failure class | Distinguish client errors from credential, capacity and upstream failures. |
| Credential health | Cooling/disabled credentials shrink capacity before users notice. |
| Wallet integrity / reconciliation | Drift is a financial incident, not a dashboard warning. |
| Disk usage | SQLite growth plus backups; the volume is not a cache. |
| RSS and CPU | Compare against your own baseline; published budgets are gates, not promises. |

The project publishes measurement methods and budgets in `docs/OPERATIONS.md`. Do not treat a synthetic number as a capacity guarantee for your hardware and upstream mix.

## Upgrade checklist

1. Read the changelog and the schema generation.
2. Stop the service.
3. Copy the whole data directory.
4. Run `hermes-router migrate --db …`.
5. Start the new binary.
6. Check `/ready` and one canary request with a real key.
7. Keep the old binary and backup until the canary is stable.

## Next

- [Configuration](./configure.md) — flags and environment variables.
- [Billing & wallet](./../concepts/billing.md) — reconciliation and conservation.
