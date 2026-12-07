---
title: Built-in drivers
description: The 12 first-party driver crates (14 registered names), their protocols, default base URLs, catalog support, balance queries and credential type.
---

# Built-in drivers

Hermes Router ships **12 first-party driver crates** that register **14 driver names**. `agnes` and `opencode` are bases with two facades each; the base names are not registered.

- `agnes` → `agnes-intl`, `agnes-cn`
- `opencode` → `opencode-zen`, `opencode-go`

Drivers declare vendor facts and protocols. The wire adapters live in `hermes-core`.

<DriverTable />

## Notes

- All first-party drivers use API keys; `ollama` may use an empty key.
- `anthropic` and `gemini` are first-party drivers with built-in endpoints, not only protocol adapters. `custom` still covers any other compatible endpoint.
- `zai` has no live model catalog (`list_models=false`); add upstream models manually.
- Only `deepseek` and `openrouter` implement upstream balance queries. Other drivers return `balance_unsupported`.
- `ollama` is self-hosted and its key may be empty; enter your own base URL.
- `custom` has no default base URL and supports all four protocol legs.
- Base URLs are protocol-scoped. An OpenAI-compatible base usually ends in `/v1`; Anthropic and Gemini append their own version paths to the instance root. Put the OpenAI endpoint first when a provider has several endpoints.
- MiniMax CN (`api.minimax.cn`), Moonshot CN (`api.moonshot.cn`) and Z.AI BigModel (`open.bigmodel.cn`) are registered but disabled by default; enable the endpoint you need.

## Protocol names

| Name | Wire |
|---|---|
| `openai-completions` | OpenAI Chat Completions |
| `openai-responses` | OpenAI Responses |
| `anthropic-messages` | Anthropic Messages |
| `gemini` | Google Gemini `generateContent` |

When the ingress protocol is inside the provider's effective protocol set, the request is relayed natively. Otherwise, if conversion is enabled, it is converted to the first effective protocol. A target that cannot represent the request is rejected explicitly.

## Adding a driver

A new vendor driver needs a crate under `rust/drivers/vendors/<name>`, a `DriverManifest` and registration, a five-language `i18n.json`, workspace and bundle wiring, boundary rules, contract tests and an update to the driver-set gate. The full contract is in [`docs/DRIVERS.md`](https://github.com/lioisme/hermes-router/blob/main/docs/DRIVERS.md); protocol rules are in [`docs/PROTOCOLS.md`](https://github.com/lioisme/hermes-router/blob/main/docs/PROTOCOLS.md).

`custom` is the escape hatch when no first-party driver exists: point it at a compatible base URL, choose the protocol legs and use it without a new crate.

## Next

- [API surface](./api.md) — how endpoints and credentials are created.
- [Migrate from NewAPI](../migrate/newapi.md) — mapping old channel types onto these drivers.
