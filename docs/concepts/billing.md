---
title: Billing & wallet
description: Micro-USD accounting, five price fields, the balance gate, wallet holds, settlement, payer/payee rules, the double-entry ledger and conservation checks.
---

# Billing & wallet

Hermes Router keeps money in integer **micro-USD**. One US dollar is `1,000,000` micros. Every balance, hold, charge, receivable and ledger entry uses that unit; floating point appears only at the API boundary when a human enters dollars.

## Price calculation

A platform model carries five prices:

| Price | Meaning |
|---|---|
| Input | Prompt tokens that are not cache reads |
| Output | Completion tokens |
| Cache read | Prompt tokens served from the upstream cache |
| Cache write | Prompt tokens written to the upstream cache (one-hour cache = five-minute × 1.6) |
| Per request | Flat price when `pricing_mode = per_request` |

For `per_token` models:

```text
uncached   = max(prompt − cached − cache_write, 0)
write_rate = cache_write_price > 0 ? cache_write_price : input_price
write_1h   = min(cache_write_1h, cache_write)
write_5m   = cache_write − write_1h

cost = (uncached × input_price
      + completion × output_price
      + cached × cache_read_price
      + write_5m × write_rate
      + write_1h × round(write_rate × 1.6)) / 1M
```

A zero `cache_write_price` falls back to the input rate, not to free cache writes.

`per_request` models use the flat price instead; token counts remain observable but do not change the charge. Arithmetic is half-up integer rounding; no floating point enters the ledger.

The public create/update payload exposes input, output, cache-read and per-request prices, plus sale/purchase multipliers. The model row also carries a **cache-write** price, but that field is not settable through the public create/update payload in this build.

The sale price is what the caller pays; the purchase price is what a producer receives. `purchase ≤ sale` is enforced. At request start the gateway freezes a **PriceBook snapshot** into the call row: list price, multiplier, quote, rates and price version. A later price change does not rewrite history.

## Balance gate

Before an upstream call:

1. The invoker resolves the platform model's standard price.
2. It estimates an upper bound: 8192 prompt tokens and `max_tokens` (or 4096 completion tokens).
3. If the wallet balance is below the estimate and no quota card covers the call, it returns HTTP `402 insufficient_balance` without contacting upstream.

Own-credential legs and platform-funded (`free` / `test`) legs skip the hold; a matched reward quota card also skips the gate and is charged at settlement. The hold is placed after a route is selected and before the upstream call.

## Holds and settlement

1. The invoker computes a quote and creates a **wallet hold**. A hold is a virtual reservation: it changes available balance (`balance − held`), not the balance itself, and writes no transaction.
2. The upstream call runs.
3. Settlement is idempotent on `request_id`. A replayed settlement returns the existing amount instead of charging twice.
4. The charge is split into `charged` and `unbilled` according to available funds. `unbilled` becomes a platform receivable.
5. The user wallet is debited with a conditional update. The platform wallet receives a mirror transfer.
6. One double-entry `usage_charge` transaction is written; producer income is credited to the credential submitter.
7. Quota-card coverage, if any, is recorded as platform-subsidized spend.

Holds have a default TTL of 900 seconds and are reclaimed by the maintenance path. `Σheld ≤ balance` is enforced; a hold cannot overdraw a wallet. If the final cost exceeds the hold, the difference is recorded as `unbilled_micros`; the response is not failed after the fact.

## Payer and payee

| Model tier | Payer | Payee |
|---|---|---|
| Own credential (submitter = caller) | — | — |
| `free` / `test` | Platform wallet | Producer, or platform if there is no producer |
| Normal | User wallet | Producer if the credential belongs to another user; otherwise platform |

An own-credential call is free: no wallet debit, no producer income and no ledger settlement. A producer is a user who submitted the upstream credential and is not the caller; producer earnings are credited to that user's wallet.

## Wallet flows

| Flow | User wallet | Platform wallet | Ledger |
|---|---|---|---|
| Redeem code minted | — | escrow reserved | equity → redeem escrow |
| Redeem code used | + value | escrow released | redeem escrow → user wallet |
| Online top-up settled | + (amount − receivables cleared) | − (amount − receivables cleared) | open receivable → revenue, then PSP clearing → user wallet |
| Admin adjustment | ± amount | ∓ amount | equity ↔ user wallet |
| Inference charge | − charged | + charged | user wallet → platform revenue |
| Producer income | + cost (producer) | − cost | platform cost/subsidy → producer |
| Unbilled amount | no balance change | — (separate receivable ledger) | platform receivable → platform revenue |
| Withdrawal requested | − amount | + amount | user wallet → withdrawal payable |
| Withdrawal paid | — | — | payable → PSP clearing |
| Withdrawal rejected | + amount | − amount | payable → user wallet |
| Platform injection | — | + amount | no double-entry leg |

## Conservation

The invariant is:

```text
Σ(user wallets)
+ platform wallet
+ outstanding escrow
− Σ(platform injections)
≡ conservation baseline
```

`outstanding escrow` is the unused value of active redeem codes. Drift is a top-severity financial incident: the system reports it and **does not auto-reconcile**. The admin reconciliation surface has four sections: identity (ledger sums match balances), settlement (user/platform rows, negative margin, unpaid), conservation (drift = 0) and holds (coverage violations = 0).

## Top-ups, redeem codes, withdrawals

- **Top-ups** are payment orders. State machine: `pending → paid → settled`; `expired / canceled / failed` are recoverable if a verified callback arrives late. The amount is frozen at creation; a provider callback amount is only compared, never trusted as the price. Notifications are signature-verified before any order or wallet write, and restricted to the configured source CIDRs when that allowlist is non-empty; rejected attempts are recorded in the attempt ledger.
- **Redeem codes** are minted against escrow, redeemed once per use up to `max_uses`, and return unused escrow when disabled or deleted.
- **Withdrawals** debit the user and move funds to a payable account on request. Payment and rejection are separate finance actions. Withdrawals are disabled by default.
- **Top-ups are disabled by default** and require at least one configured payment channel. CNY channels also require `payment_cny_per_usd_micros`; the gateway does not call external FX services.
- Platform minting is admin-only and audited. Requests of **1000 USD or more** need a second approval; the per-target-user daily cumulative limit is **10,000,000 USD**; insufficient platform backing returns HTTP `400 platform_insufficient_backing`.

## Defaults worth knowing

| Setting | Default |
|---|---|
| `topup_enabled` | false |
| `withdraw_enabled` | false |
| Top-up amount range | 5–1000 USD |
| Top-up order TTL | 900 s |
| Max pending orders per user | 1 |
| `wallet_hold_enabled` | true |
| Wallet hold TTL | 900 s |
| Platform wallet negative limit | 10,000 USD |
| Admin adjustment / mint ≥ 1000 USD | requires a second finance admin |

## Migration implications

- User quota is wallet balance. When importing from a quota-based gateway, convert to USD first and then to micros.
- A single admin adjustment of 1000 USD or more returns `202` and needs a second finance administrator. For larger balances, split the adjustment, use redeem codes, or create a second finance admin at the database level.
- The platform wallet starts at zero with a 10,000 USD negative limit. If the total migrated balance exceeds that, inject platform funds first.
- Cache-write prices are not settable through the public create/update payload in this build; preserve them outside the API or accept the limitation.
- API keys, passwords, subscriptions and per-key quotas do not exist as importable entities. See [Migrate from NewAPI](../migrate/newapi.md) for the exact mapping.

## Next

- [Routing & failover](./routing.md) — how a call reaches a provider.
- [Migrate from NewAPI](../migrate/newapi.md) — quota conversion and cutover.
