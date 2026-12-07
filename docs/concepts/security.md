---
title: Credentials & security
description: JWT sessions, per-user API keys, encrypted upstream credentials, admin roles, owner predicates, payment callback verification and the AGPL source offer.
---

# Credentials & security

The gateway sits between callers and upstream keys. It therefore holds two different kinds of secrets: the keys callers use, and the keys it uses upstream. They are stored differently.

## Caller authentication

| Mechanism | Where it works | Details |
|---|---|---|
| JWT access token | Console, account APIs and gateway inference | Short-lived (15 minutes by default), signed HS256. |
| Refresh token | `/api/v1/auth/refresh` | 7 days by default. Sessions can be revoked by bumping `token_version`. |
| API key | `/v1/*` plus usage/catalog routes (GatewayAuth) | Per-user; the owner can reveal the full value later. Prefix defaults to `sk`. |
| `x-api-key` | All gateway ingress | Anthropic SDK style; same auth chain. |
| `x-goog-api-key` | All gateway ingress | Gemini SDK style; same auth chain. |

API keys cannot manage keys, wallets or admin resources. Management calls require a JWT.

A JWT is validated against the user record, the active flag and `token_version`. Changing a password, disabling a user or revoking sessions invalidates existing access tokens at the next request.

::: warning Stateless refresh
Refresh tokens are self-contained and valid until expiry. The server keeps no per-session store and does not consume a `jti` on every refresh. Force logout by bumping `token_version` (password change, disabling the user, revoke-all). If a refresh token leaks, revoke that session generation; rotating to a new token alone does not invalidate the leaked one.
:::

## Per-user API keys

- Format: `{prefix}-` + 43 base64url characters (32 random bytes). The prefix is the `api_key_prefix` setting, default `sk` (1–8 lowercase characters).
- The database stores a SHA-256 hash for lookup and an encrypted copy for self-service reveal.
- The full key is returned at creation and can be revealed later by its owner; the list shows only `sk-xxxxxx…abcd`.
- Default limit: 10 active keys per user (`max_api_keys_per_user`, max 100).
- Keys have no per-key model allowlist, IP allowlist, expiry or quota. Those concepts are not implemented. Disable or delete the key instead.

## Upstream credentials

- API keys and OAuth material are encrypted with AES-256-GCM before storage.
- Ciphertext is bound to a domain-specific AAD, so a credential ciphertext cannot be replayed in another domain.
- The master key comes from `HERMES_ROUTER_CHANNEL_SECRET`, or is generated as `hermes-router.secret` in the data directory.
- Decryption happens in the invoker, the admin reveal path, the user’s own credential reveal/probe paths, credential validation/balance handlers and upstream OAuth flows.
- Mail/OAuth decrypt failures at startup are fail-closed and exposed through `/ready`; provider credentials are decrypted per request. A database with ciphertext but no master key is not silently “empty”.
- The master key can be rotated with the admin rotate-secret endpoint; ciphertext domains are re-encrypted together.

## Roles and authorization

| Role | Scope |
|---|---|
| `super_admin` | Admin API; the initial admin also owns secret rotation. |
| `finance_admin` | Admin API; may approve a mint requested by another admin. |
| `finance_operator` | Admin API; the route guard does not narrow it further today. |
| `none` | Ordinary user; no admin surface. |

The **first registered account** becomes `super_admin` and is marked as the initial admin. It cannot be deleted or disabled from the console. Creating a second admin is not exposed through the API or console; it requires a database operation by the operator. The admin guard admits all three admin roles without per-role route narrowing; `rotate-secret` is restricted to the initial admin, and mint approval refuses self-approval. Plan for that before you need two-person approval on large wallet adjustments.

User-owned rows are read and written with an owner predicate in the SQL. Cross-owner access returns `404`, not `403`, so the API does not confirm that another user’s object exists.

## Payment and webhook safety

- Payment callbacks are unauthenticated by design but signature-verified and restricted to configured source CIDRs.
- Signature verification happens before any order, wallet or ledger write; rejected callbacks are still recorded in the attempt ledger.
- The notified amount is compared with the frozen order amount; it is not accepted as a new price.
- Replays are idempotent and recorded in a callback-attempt ledger with a closed set of outcomes.
- Mail senders, payment channels and OAuth client secrets are encrypted like upstream credentials.

## Transport and exposure

- Put TLS in front of the gateway. The binary serves HTTP; use a reverse proxy or a private network.
- Set `--trusted-proxy` to the proxy CIDR; loopback is trusted by default.
- `/metrics` is loopback-only unless `HERMES_ROUTER_METRICS_TOKEN` is set. Send it as `Authorization: Bearer …` or `x-metrics-token`.
- Do not expose the data directory. It contains the database and both key files.
- One process per database. The file lease prevents a second writer, but it does not protect you from copying a live database file without a checkpoint.

## What this is not

- No hardware-backed key store. The master key is a file unless you inject it from your own secret manager.
- No per-key quotas, IP allowlists or model allowlists.
- No multi-tenant isolation beyond application-level ownership and admin roles.
- No audit-grade append-only external log sink; the console and database are the record.

## License and name

Hermes Router is licensed **AGPL-3.0-only**. Network users can obtain the corresponding source at the project repository. `NOTICE` records the copyright and source links.

Hermes Router is an independent project. It is **not affiliated with, endorsed by, or connected to Hermes Agent** or any other product using the name “Hermes”. The shared name is coincidental.

## Reporting a vulnerability

Do not open a public issue for a suspected vulnerability. Follow the repository’s `SECURITY.md` and contact the maintainer privately. Include the version, a reproduction and the impact; avoid including live secrets.

## Next

- [Billing & wallet](./billing.md) — the financial invariants.
- [Operate and monitor](./../guide/operate.md) — backups and key rotation in practice.
