---
title: Encaminhamento e failover
description: Modelos de plataforma, modelos upstream, pernas de rota, seis estratégias de seleção, quatro políticas de tentativa, saúde persistente das credenciais e os limites atuais.
---

# Encaminhamento e failover

O encaminhamento responde a uma pergunta: dado um modelo de plataforma e um pedido, qual é a chamada upstream a tentar primeiro e o que acontece quando falha?

## A cadeia

```text
platform model (what callers ask for)
  └─ route leg (priority, weight, active)
       └─ upstream model (the wire ID sent upstream)
            └─ provider (driver, base URL, config)
                 ├─ endpoint (base URL + protocol scope)
                 └─ credential (upstream API key)
```

| Termo | Significado |
|---|---|
| **Provedor** | Uma ligação upstream configurada: driver, URL base e credenciais. |
| **Modelo upstream** | O ID do modelo enviado ao provedor, por exemplo `agnes-2.0-flash`. |
| **Modelo de plataforma** | O nome do modelo que os seus chamadores usam, com preços e rotas. |
| **Perna de rota** | Uma ligação de um modelo de plataforma a um modelo upstream, com peso e prioridade. |
| **Endpoint** | Um URL base do lado do provedor limitado a um ou mais protocolos. |
| **Credencial** | Uma credencial de provedor. A sua saúde é persistida. |

Um modelo de plataforma pode ter muitas pernas. Uma perna pode apontar para o mesmo modelo upstream através de provedores diferentes. A ordem dos candidatos é construída a partir das pernas ativas e depois dos modelos upstream, provedores e endpoints ativos.

## Seis estratégias de seleção

| Estratégia | Comportamento atual |
|---|---|
| `priority_weight` (predefinição) | Agrupa as pernas ativas por prioridade ascendente; dentro de uma camada de prioridade, o round-robin ponderado suave escolhe a primeira perna; as restantes pernas da camada são alternativas. |
| `weighted_round_robin` | Trata todas as pernas ativas como uma camada; o round-robin ponderado suave escolhe a primeira. |
| `failover` | Ordem pura `(priority ASC, weight DESC)`. Sem estado de rotação. |
| `random` | Escolha aleatória ponderada para a primeira perna; as restantes seguem a ordem cíclica a partir da perna escolhida. |
| `least_inflight` | Contagem de pedidos em curso ascendente, estável em caso de empate. |
| `least_cost` | Ordem SWRR, depois uma ordenação estável por preço ascendente. |

::: warning Limites atuais
`least_cost` usa o preço do modelo de plataforma para todas as pernas. Quando todas as pernas partilham esse preço, a ordem efetiva é igual ao SWRR. É uma limitação atual da tabela de preços, não um interruptor oculto.
:::

## Políticas de tentativa

A política de tentativa decide como as credenciais e os endpoints são combinados dentro de uma perna de rota escolhida.

| Política | Sequência |
|---|---|
| `credential_major` (predefinição) | Esgota as chaves a partir do início da rotação; para cada chave, percorre os endpoints por prioridade. |
| `round_robin_endpoint_major` | Endpoints primeiro: percorre todas as chaves de um endpoint e depois passa ao endpoint seguinte. |
| `weighted_random` | Roda a lista de endpoints por uma cabeça aleatória e depois executa o ciclo normal, com chave primeiro, sobre a lista rodada. |
| `fill_first` | Orientada a chaves: uma chave esgota todos os endpoints antes da chave seguinte. Atualmente gera a mesma sequência que `credential_major`; o tipo separado existe, mas ainda não há diferença de comportamento. |

## Saúde das credenciais

| Estado | Selecionada? | Persistida? | Escrita quando |
|---|---|---|---|
| `active` | sim | sim | Qualquer chamada bem-sucedida também atualiza a saúde. |
| `cooling` | não, até `cooldown_until` | sim | `429` (pelo menos 30 s) ou `5xx` (60 s). |
| `disabled` | não | sim | O upstream rejeita autenticação, saldo ou permissão (`401/403/402`). |
| `retired` | não | sim | Nenhum caminho de código o escreve hoje; se existir, é tratado como estado de bloqueio. |

Uma linha de saúde em falta significa selecionável (equivalente a `active`). `disabled` não tem botão de restauro manual na consola atual; a recuperação faz-se substituindo a credencial ou removendo a linha de saúde. `retired` é excluído permanentemente, mas nenhuma ação de administração o define atualmente.

O disjuntor em processo é uma segunda camada. A despromoção escreve apenas uma de três chaves de cobertura: `(channel, *, *)`, `(channel, endpoint, *)` ou `(channel, *, credential)` — nunca o triplo combinado. Cada chave tem `Closed / Open / HalfOpen`, cooldown exponencial limitado por `resilience_backoff_cap_secs` (predefinição 3600 s, máximo 86400 s) e uma sonda half-open.

## Tratamento de falhas

- Mudar para outra perna não dorme.
- A nova tentativa na mesma perna está desativada por omissão (`retry_same_leg_max = 0`) e aplica-se apenas a falhas de transporte e de análise.
- Uma classificação determina o nível de despromoção: credencial, endpoint, canal ou nenhuma despromoção.
- Os pedidos em streaming não fazem failover após o primeiro byte.
- O esgotamento de candidatos devolve o último erro; o `Retry-After` do upstream dimensiona o cooldown e as janelas de conta, mas não é devolvido como cabeçalho de resposta; o gateway não dorme durante o cooldown.
- As desconexões do cliente e os candidatos esgotados são terminais.
- A janela de conta (`channel_id`, `account_key`) pode bloquear permanentemente uma conta após um 429 de quota esgotada. É fail-closed: se todas as contas estiverem bloqueadas, a sequência de tentativas fica vazia e a camada de rota avança.
- Uma janela de taxa de erros ao nível do canal (60 s, pelo menos 20 amostras, ≥65% de falhas) faz com que esse canal se afaste durante a ronda.

## Definições

| Chave | Predefinição | Intervalo |
|---|---|---|
| `leg_cooldown_secs` | 60 | 0–3600; 0 desativa a quebra de circuito |
| `upstream_attempt_cap` | 6 | 1–32 |
| `rematch_max_attempts` | 8 | 1–64 |
| `retry_same_leg_max` | 0 | 0–5 |
| `retry_total_time_budget_ms` | 0 | 0–600000 |
| `resilience_failure_threshold` | 1 | 1–10 |
| `resilience_backoff_multiplier_permille` | 2000 | 1000–10000 |
| `resilience_backoff_cap_secs` | 3600 | 60–86400 |
| `resilience_error_rate_window_secs` | 60 | 0–3600; 0 desativa |
| `resilience_error_rate_min_samples` | 20 | 1–1000 |
| `resilience_error_rate_threshold_permille` | 650 | 1–1000 |
| `resilience_half_open_probes` | 1 | 1–10; atualmente sem consumidor — o disjuntor admite exatamente uma sonda |
| `rematch_on_empty` | true | Repetir uma resposta 200 com conteúdo vazio |

## Lacunas conhecidas

- `least_cost` ainda não é diferenciado por perna de rota; todas as pernas de um modelo de plataforma partilham um preço.
- `fill_first` e `credential_major` geram atualmente a mesma sequência de tentativas por chave.
- Sem escalabilidade horizontal: o estado de encaminhamento e o SQLite são locais ao processo / de escritor único.

Estas lacunas estão listadas para que possa planear em conformidade. Não são comportamento prometido.

## Seguinte

- [Faturação e carteira](./billing.md) — o que acontece depois de uma perna ter sucesso.
- [Superfície da API](./../reference/api.md) — endpoints de administração para modelos e rotas.
