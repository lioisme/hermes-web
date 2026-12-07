---
title: Routing & failover
description: Platform models, upstream models, route legs, six selection strategies, four attempt policies, persistent credential health and the current limits.
---

# Routing & failover

Routing answers one question: given a platform model and a request, which upstream call should be attempted first, and what happens when it fails?

## The chain

```text
platform model (what callers ask for)
  └─ route leg (priority, weight, active)
       └─ upstream model (the wire ID sent upstream)
            └─ provider (driver, base URL, config)
                 ├─ endpoint (base URL + protocol scope)
                 └─ credential (upstream API key)
```

| Term | Meaning |
|---|---|
| **Provider** | A configured upstream connection: driver, base URL and credentials. |
| **Upstream model** | The model ID sent to the provider, for example `agnes-2.0-flash`. |
| **Platform model** | The model name your callers use, with prices and routes. |
| **Route leg** | A link from a platform model to an upstream model, with weight and priority. |
| **Endpoint** | A provider-side base URL scoped to one or more protocols. |
| **Credential** | A provider credential. Its health is persisted. |

A platform model can have many legs. A leg can point to the same upstream model through different providers. The candidate order is built from active legs, then active upstream models, providers and endpoints.

## Six selection strategies

| Strategy | Current behavior |
|---|---|
| `priority_weight` (default) | Group active legs by ascending priority; inside a priority layer, smooth weighted round-robin picks the first leg; remaining legs in the layer are fallbacks. |
| `weighted_round_robin` | Treat all active legs as one layer; smooth weighted round-robin picks the first. |
| `failover` | Pure `(priority ASC, weight DESC)` order. No rotation state. |
| `random` | Weighted random pick for the first leg; the rest follow the cyclic order starting at the picked leg. |
| `least_inflight` | Ascending in-flight count, stable for ties. |
| `least_cost` | SWRR order, then a stable ascending price sort. |

::: warning Current limits
`least_cost` uses the platform model’s price for every leg. When all legs of a platform model share that price, the effective order equals SWRR. This is a current price-book limitation, not a hidden switch.
:::

## Attempt policies

The attempt policy decides how credentials and endpoints are combined inside a chosen route leg.

| Policy | Sequence |
|---|---|
| `credential_major` (default) | Exhaust keys from the rotation start; for each key, walk endpoints by priority. |
| `round_robin_endpoint_major` | Endpoints first: walk all keys for one endpoint, then move to the next endpoint. |
| `weighted_random` | Rotate the endpoint list by a random head, then run the normal key-major loop over that rotated list. |
| `fill_first` | Key-major: one key drains all endpoints before the next key. It currently emits the same sequence as `credential_major`; the separate policy kind exists, but there is no behavioral difference yet. |

## Credential health

| State | Selected? | Persisted? | Written when |
|---|---|---|---|
| `active` | yes | yes | Any successful call also refreshes health. |
| `cooling` | no, until `cooldown_until` | yes | `429` (at least 30 s) or `5xx` (60 s). |
| `disabled` | no | yes | Upstream rejects auth, balance or permission (`401/403/402`). |
| `retired` | no | yes | No code path writes it today; if present, it is honored as a blocking state. |

A missing health row means selectable (equivalent to `active`). `disabled` has no manual restore button in the current console; recovery is by replacing the credential or removing the health row. `retired` is permanently excluded, but no admin action currently sets it.

In-process circuit breaking is a second layer. Demotion writes one of three covering keys: `(channel, *, *)`, `(channel, endpoint, *)` or `(channel, *, credential)` — never a combined triple. Each key has `Closed / Open / HalfOpen`, exponential cooldown capped by `resilience_backoff_cap_secs` (default 3600 s, maximum 86400 s), and one half-open probe.

## Failure handling

- Switching to another leg does not sleep.
- Same-leg retry is off by default (`retry_same_leg_max = 0`) and applies only to transport and parse failures.
- A classification determines the demotion level: credential, endpoint, channel, or no demotion.
- Streaming requests do not fail over after the first byte.
- Candidate exhaustion returns the last error; the upstream `Retry-After` sizes cooldown and account windows but is not echoed as a response header, and the gateway does not sleep through the cooldown.
- Client disconnects and exhausted candidates are terminal.
- The account window (`channel_id`, `account_key`) can permanently block an account after a quota-exhaustion 429. It is fail-closed: if every account is blocked, the attempt sequence is empty and the route layer moves on.
- A channel-level error-rate window (60 s, at least 20 samples, ≥65% failures) makes that channel step aside for the round.

## Settings

| Key | Default | Range |
|---|---|---|
| `leg_cooldown_secs` | 60 | 0–3600; 0 disables circuit breaking |
| `upstream_attempt_cap` | 6 | 1–32 |
| `rematch_max_attempts` | 8 | 1–64 |
| `retry_same_leg_max` | 0 | 0–5 |
| `retry_total_time_budget_ms` | 0 | 0–600000 |
| `resilience_failure_threshold` | 1 | 1–10 |
| `resilience_backoff_multiplier_permille` | 2000 | 1000–10000 |
| `resilience_backoff_cap_secs` | 3600 | 60–86400 |
| `resilience_error_rate_window_secs` | 60 | 0–3600; 0 disables |
| `resilience_error_rate_min_samples` | 20 | 1–1000 |
| `resilience_error_rate_threshold_permille` | 650 | 1–1000 |
| `resilience_half_open_probes` | 1 | 1–10; currently unused — the breaker admits exactly one probe |
| `rematch_on_empty` | true | Retry a 200 response with empty content |

## Known gaps

- `least_cost` is not yet differentiated per route leg; all legs of a platform model share one price.
- `fill_first` and `credential_major` currently produce the same key-major attempt sequence.
- No horizontal scaling: routing state and SQLite are process-local / single-writer.

These gaps are listed so you can plan around them. They are not promised behavior.

## Next

- [Billing & wallet](./billing.md) — what happens after a leg succeeds.
- [API surface](./../reference/api.md) — admin endpoints for models and routes.
