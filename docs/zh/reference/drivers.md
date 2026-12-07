---
title: 内置驱动
description: 12 个第一方驱动 crate（14 个注册名）的协议、默认 Base URL、模型目录、余额查询与凭证类型。
---

# 内置驱动

Hermes Router 内置 **12 个第一方驱动 crate**，注册 **14 个驱动名**。`agnes` 与 `opencode` 各注册两个门面，基础名本身不注册：

- `agnes` → `agnes-intl`、`agnes-cn`
- `opencode` → `opencode-zen`、`opencode-go`

驱动只声明厂商事实与协议；wire 适配器住在 `hermes-core`。

<DriverTable />

## 说明

- 所有第一方驱动都使用 API 密钥；`ollama` 可以为空。
- `anthropic` 与 `gemini` 已经是带内置接入点的第一方驱动，不再只是协议适配器；其它兼容端点仍可用 `custom`。
- `zai` 没有实时模型目录（`list_models=false`），需手工添加上游模型。
- 只有 `deepseek` 与 `openrouter` 实现上游余额查询；其余驱动返回 `balance_unsupported`。
- `ollama` 自部署，Key 可为空；Base URL 自己填。
- `custom` 没有默认 Base URL，支持四种协议腿。
- Base URL 按协议分址。OpenAI 兼容 Base 通常以 `/v1` 结尾；Anthropic 与 Gemini 在实例根路径上追加各自的版本路径。多个接入点时把 OpenAI 接入点放第一位。
- MiniMax 中国域（`api.minimax.cn`）、Moonshot 中国域（`api.moonshot.cn`）与 Z.AI BigModel（`open.bigmodel.cn`）已注册但默认停用；按需启用。

## 协议名

| 名称 | Wire |
|---|---|
| `openai-completions` | OpenAI Chat Completions |
| `openai-responses` | OpenAI Responses |
| `anthropic-messages` | Anthropic Messages |
| `gemini` | Google Gemini `generateContent` |

入口协议在提供商有效协议集内时，请求走原生转发；否则在开启转换时转成第一个有效协议。目标无法承载的请求会显式拒绝。

## 新增驱动

新厂商驱动需要 `rust/drivers/vendors/<name>` 下的 crate、`DriverManifest` 与注册、五语 `i18n.json`、workspace 与 bundle 接线、边界规则、契约测试，以及驱动集合门禁更新。完整契约见 [`docs/DRIVERS.md`](https://github.com/lioisme/hermes-router/blob/main/docs/DRIVERS.md)；协议规则见 [`docs/PROTOCOLS.md`](https://github.com/lioisme/hermes-router/blob/main/docs/PROTOCOLS.md)。

没有第一方驱动时，`custom` 就是逃生口：填兼容 Base URL、选择协议腿即可，不必新增 crate。

## 下一步

- [API 面](./api.md) — 如何创建接入点与凭证。
- [从 NewAPI 迁移](../migrate/newapi.md) — 旧渠道类型到这些驱动的映射。
