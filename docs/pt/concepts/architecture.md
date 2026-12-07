---
title: Arquitetura
description: O que o binário único contém, como um pedido passa da autenticação à liquidação e onde fica a fronteira entre o hermes-router e o hermes-core.
---

# Arquitetura

O Hermes Router é um único processo com quatro responsabilidades: servir a API, retransmitir inferência, manter a contabilidade e servir a consola.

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

## Um binário, quatro tarefas

| Componente | Responsabilidade |
|---|---|
| Interface HTTP | Rotas Axum, middleware, IDs de pedido, limites de corpo, streaming. |
| Adaptadores de entrada | Analisar OpenAI Chat, Responses, Anthropic Messages e Gemini; preservar os corpos do mesmo protocolo. |
| Invoker | O único caminho de chamada upstream. Verifica a carteira, reserva fundos, seleciona uma rota, chama, mede e escreve no livro-razão. |
| Serviços de domínio | Identidade, utilizadores, comércio, correio, anúncios, OAuth, pagamentos, análise de utilização. |
| Consola | Vue 3 + shadcn-vue, compilada para o binário por `rust-embed`. |
| Superfície de operações | `/health`, `/ready`, `/metrics`, cópia de segurança/restauro, migração offline. |

Não há Redis, nem fila de mensagens, nem ORM, nem segundo cliente HTTP. São restrições do projeto, não funcionalidades em falta para adicionar mais tarde.

## Caminho do pedido

1. **Autenticar.** Uma sessão JWT ou uma chave `sk-` por utilizador. Os predicados de proprietário fazem parte do SQL que lê as linhas pertencentes ao utilizador.
2. **Admitir.** Verificar o estado do modelo de plataforma e o portão de saldo só de leitura.
3. **Encaminhar.** Construir uma cadeia candidata: modelo de plataforma → perna da rota → modelo upstream → provedor → endpoint → credencial.
4. **Reservar.** Reservar um montante em micro-USD da carteira após escolher a rota e imediatamente antes da chamada upstream. Uma reserva não é uma transação e não altera o saldo; o saldo disponível é `balance − held`.
5. **Chamar.** Usar o protocolo nativo quando o provedor o suporta. Converter apenas quando os dialetos de entrada e saída diferem e a conversão está ativada.
6. **Medir.** Ler os tokens de prompt, de conclusão e em cache a partir da utilização upstream; assinalar a utilização estimada quando o upstream a omite.
7. **Liquidar.** Escrever uma transação de utilização idempotente, atualizar o livro-razão de partidas dobradas, creditar o rendimento do produtor e registar um valor a receber se o saldo não cobriu a chamada.

O preço é capturado no início do pedido. Uma alteração de preço posterior não reescreve uma linha histórica.

## Modelo de dados num parágrafo

Uma **instância de provedor** é uma ligação upstream configurada (driver, URL base, credenciais). Cada provedor tem **modelos upstream** — os IDs de rede enviados para esse upstream. Um **modelo de plataforma** é o nome que os seus chamadores veem, com preços e um conjunto de **pernas de rota** apontando para modelos upstream. Uma perna de rota transporta peso e prioridade. Uma **credencial** pertence a um provedor; a sua saúde é persistida separadamente. Uma **carteira** pertence a um utilizador; cada movimento de dinheiro é uma transação apenas de adição mais uma entrada no livro-razão, exceto as injeções explícitas da plataforma.

## Armazenamento de escritor único

- SQLite com WAL, `synchronous=NORMAL`, chaves estrangeiras ativadas.
- Um processo por base de dados. Um lease de ficheiro `{db}.lock` é obtido antes de qualquer caminho de escrita; um segundo processo falha rapidamente.
- As escritas são serializadas. `busy_timeout` espera; não torna os escritores concorrentes seguros.
- Não é efetuada migração de esquema em tempo de execução. `hermes-router migrate` atualiza uma base de dados existente offline.

Este é o principal compromisso de escalabilidade. Só uma instância é suportada. A operação multi-nó exigiria externalizar os limites de taxa, o cursor SWRR e os buffers de decisão; não está implementada.

## Fronteira do hermes-core

O `hermes-core` é um workspace de biblioteca, não um serviço. É responsável por:

- algoritmos de encaminhamento e estado técnico local ao processo
- adaptadores de protocolo e tipos de rede canónicos
- contratos de drivers e política de transporte
- aritmética de preços com inteiros
- resumos genéricos de utilização e analisadores de catálogo de modelos

O `hermes-router` detém a aplicação: esquemas, identidade, permissões, registos do ciclo de vida dos pedidos, liquidação, tabelas de preços, credenciais, a consola e a implementação. A fronteira está documentada em `docs/CORE_BOUNDARY.md` e é imposta por uma barreira de dependências.

## O que o binário não inclui

- Um modelo. O upstream é trazido por você.
- Um plano de controlo alojado. A consola é local à instância.
- Uma garantia de isolamento multi-inquilino além dos predicados de proprietário e dos papéis de administração da aplicação.
- Uma base de dados escalável horizontalmente. O SQLite é o armazenamento suportado.

## Seguinte

- [Encaminhamento e failover](./routing.md) — como a cadeia candidata é ordenada.
- [Faturação e carteira](./billing.md) — como funcionam as reservas e a liquidação.
- [Operar e monitorizar](./../guide/operate.md) — saúde, cópias de segurança e atualizações.
