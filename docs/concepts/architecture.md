---
title: Architecture
description: What the single binary contains, how a request moves from auth to settlement, and where the boundary between hermes-router and hermes-core sits.
---

# Architecture

Hermes Router is one process with four responsibilities: serve the API, relay inference, keep the books, and serve the console.

```text
            ┌──────────── clients ────────────┐
            │ OpenAI SDK · Claude Code ·      │
            │ Gemini SDK · Cursor / Cline     │
            └────────────────┬────────────────┘
                             │ 4 ingress dialects
                    ┌────────▼────────┐
                    │    ingress      │  auth, body limits, protocol adapters
                    └────────┬────────┘
                    ┌────────▼────────┐
                    │    invoker      │  hold → route → call → meter → settle
                    └────────┬────────┘
        ┌───────────────────┼───────────────────┐
        │                   │                   │
 ┌──────▼──────┐    ┌───────▼───────┐   ┌───────▼───────┐
 │ providers   │    │ wallet/ledger │   │ SQLite (WAL)  │
 │ 12 drivers  │    │ micro-USD     │   │ single writer │
 └─────────────┘    └───────────────┘   └───────────────┘
                    ┌───────────────────────────────┐
                    │ embedded Vue console (rust-embed) │
                    └───────────────────────────────┘
```

## One binary, four jobs

| Component | Responsibility |
|---|---|
| HTTP interface | Axum routes, middleware, request IDs, body limits, streaming. |
| Ingress adapters | Parse OpenAI Chat, Responses, Anthropic Messages and Gemini; preserve same-protocol bodies. |
| Invoker | The only upstream call path. Checks the wallet, reserves funds, selects a route, calls, meters and writes the ledger. |
| Domain services | Identity, users, commerce, mail, announcements, OAuth, payments, usage analytics. |
| Console | Vue 3 + shadcn-vue, compiled into the binary by `rust-embed`. |
| Ops surface | `/health`, `/ready`, `/metrics`, backup/restore, offline migration. |

There is no Redis, no message queue, no ORM and no second HTTP client. Those are project constraints, not missing features to add later.

## Request path

1. **Authenticate.** A JWT session or a per-user `sk-` key. Owner predicates are part of the SQL that reads user-owned rows.
2. **Admit.** Check the platform model state and the read-only balance gate.
3. **Route.** Build a candidate chain: platform model → route leg → upstream model → provider → endpoint → credential.
4. **Hold.** Reserve a micro-USD amount from the wallet after a route is selected and immediately before the upstream call. A hold is not a transaction and does not change the balance; available balance is `balance − held`.
5. **Call.** Use the native protocol when the provider supports it. Convert only when the ingress and egress dialects differ and conversion is enabled.
6. **Meter.** Read prompt, completion and cached tokens from the upstream usage; flag estimated usage when the upstream omits it.
7. **Settle.** Write one idempotent usage transaction, update the double-entry ledger, credit producer income, and record a receivable if the balance did not cover the call.

Price is captured at request start. A later price change does not rewrite a historical row.

## Data model in one paragraph

A **provider instance** is a configured upstream connection (driver, base URL, credentials). Each provider has **upstream models** — the wire IDs sent to that upstream. A **platform model** is the name your callers see, with prices and a set of **route legs** pointing at upstream models. A route leg carries weight and priority. A **credential** belongs to a provider; its health is persisted separately. A **wallet** belongs to a user; every money movement is an append-only transaction plus a ledger entry, except explicit platform injections.

## Single-writer storage

- SQLite with WAL, `synchronous=NORMAL`, foreign keys on.
- One process per database. A `{db}.lock` file lease is taken before any write path; a second process fails fast.
- Writes are serialized. `busy_timeout` waits; it does not make concurrent writers safe.
- Runtime schema migration is not performed. `hermes-router migrate` upgrades an existing database offline.

This is the main scaling trade-off. One instance is supported. Multi-node operation would require externalizing rate limits, the SWRR cursor and decision buffers; it is not implemented.

## hermes-core boundary

`hermes-core` is a library workspace, not a service. It owns:

- routing algorithms and process-local technical state
- protocol adapters and canonical wire types
- driver contracts and transport policy
- integer pricing arithmetic
- generic usage summaries and model-catalog parsers

`hermes-router` owns the application: schemas, identity, permissions, request lifecycle records, settlement, price books, credentials, the console and deployment. The boundary is documented in `docs/CORE_BOUNDARY.md` and enforced by a dependency gate.

## What the binary does not include

- A model. You bring the upstream.
- A hosted control plane. The console is local to the instance.
- A multi-tenant isolation guarantee beyond the application’s owner predicates and admin roles.
- A horizontally scalable database. SQLite is the supported store.

## Next

- [Routing & failover](./routing.md) — how the candidate chain is ordered.
- [Billing & wallet](./billing.md) — how holds and settlement work.
- [Operate and monitor](./../guide/operate.md) — health, backups and upgrades.
