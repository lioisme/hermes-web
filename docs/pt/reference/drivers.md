---
title: Drivers integrados
description: Os 12 crates de drivers próprios (14 nomes registados), protocolos, Base URLs predefinidos, catálogo, consulta de saldo e tipo de credencial.
---

# Drivers integrados

O Hermes Router inclui **12 crates de drivers próprios** que registam **14 nomes de driver**. `agnes` e `opencode` são bases com duas fachadas cada; os nomes base não são registados.

- `agnes` → `agnes-intl`, `agnes-cn`
- `opencode` → `opencode-zen`, `opencode-go`

Os drivers declaram factos do fornecedor e protocolos; as implementações wire vivem no `hermes-core`.

<DriverTable />

## Notas

- Todos os drivers próprios usam chaves de API; `ollama` pode usar uma chave vazia.
- `anthropic` e `gemini` são drivers próprios com endpoints integrados; `custom` continua a cobrir qualquer outro endpoint compatível.
- `zai` não tem catálogo em tempo real (`list_models=false`); adicione os modelos upstream manualmente.
- Apenas `deepseek` e `openrouter` implementam consulta de saldo upstream. Os restantes devolvem `balance_unsupported`.
- `ollama` é auto-alojado e a chave pode ficar vazia; indique o seu próprio Base URL.
- `custom` não tem Base URL predefinido e suporta os quatro protocolos.
- O Base URL é específico do protocolo. Um base compatível com OpenAI termina normalmente em `/v1`; Anthropic e Gemini acrescentam o seu próprio caminho de versão à raiz da instância. Coloque o endpoint OpenAI primeiro quando existirem vários.
- MiniMax CN (`api.minimax.cn`), Moonshot CN (`api.moonshot.cn`) e Z.AI BigModel (`open.bigmodel.cn`) estão registados mas desativados por omissão; ative o endpoint necessário.

## Nomes dos protocolos

| Nome | Wire |
|---|---|
| `openai-completions` | OpenAI Chat Completions |
| `openai-responses` | OpenAI Responses |
| `anthropic-messages` | Anthropic Messages |
| `gemini` | Google Gemini `generateContent` |

Quando o protocolo de entrada pertence ao conjunto efetivo do provedor, o pedido é reencaminhado nativamente. Caso contrário, com a conversão ativa, é convertido para o primeiro protocolo efetivo. Um destino que não consegue representar o pedido é rejeitado explicitamente.

## Adicionar um driver

Um novo driver de fornecedor requer um crate em `rust/drivers/vendors/<name>`, um `DriverManifest` e registo, um `i18n.json` em cinco línguas, ligação ao workspace e ao bundle, regras de fronteira, testes de contrato e atualização da barreira do conjunto de drivers. O contrato completo está em [`docs/DRIVERS.md`](https://github.com/lioisme/hermes-router/blob/main/docs/DRIVERS.md); as regras de protocolo em [`docs/PROTOCOLS.md`](https://github.com/lioisme/hermes-router/blob/main/docs/PROTOCOLS.md).

`custom` é a saída quando não existe driver próprio: indique um Base URL compatível, escolha os protocolos e use-o sem criar um crate.

## Seguinte

- [Superfície da API](./api.md) — como criar endpoints e credenciais.
- [Migrar do NewAPI](../migrate/newapi.md) — mapear os tipos de canal antigos.
