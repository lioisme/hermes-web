---
title: Faturação e carteira
description: Contabilidade em micro-USD, cinco preços, portão de saldo, reservas, liquidação, pagador/beneficiário, livro de partidas dobradas e conservação.
---

# Faturação e carteira

O Hermes Router guarda dinheiro em **micro-USD** inteiros. Um dólar é `1,000,000` micros. Saldos, reservas, débitos, valores a receber e lançamentos usam esta unidade; só há decimais na fronteira da API onde uma pessoa introduz dólares.

## Cálculo de preços

Um modelo de plataforma tem cinco preços:

| Preço | Significado |
|---|---|
| Entrada | Tokens de prompt que não são leituras de cache |
| Saída | Tokens de conclusão |
| Leitura de cache | Tokens de prompt lidos do cache upstream |
| Escrita de cache | Tokens escritos no cache upstream (cache de 1 hora = preço de 5 minutos × 1,6) |
| Por pedido | Preço fixo quando `pricing_mode = per_request` |

`per_token`:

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

Um `cache_write_price` zero recorre ao preço de entrada, não a escritas gratuitas.

`per_request` usa o preço fixo; os tokens continuam observáveis mas não alteram o débito. A aritmética é de arredondamento inteiro half-up; não entra vírgula flutuante no livro.

O payload público de criação/atualização expõe entrada, saída, leitura de cache e preço por pedido, além dos multiplicadores de venda/compra. A linha do modelo também tem preço de **escrita de cache**, mas esse campo não é configurável no payload público nesta versão.

O preço de venda é o que o chamador paga; o de compra é o que o produtor recebe. `purchase ≤ sale` é imposto. No início do pedido é congelado um **snapshot PriceBook** na linha de chamada; uma alteração posterior não reescreve o histórico.

## Portão de saldo

Antes da chamada upstream, o invoker resolve o preço padrão e estima um limite superior: 8192 tokens de prompt e `max_tokens` (ou 4096) de conclusão. Se o saldo estiver abaixo da estimativa e nenhum cartão de quota cobrir o pedido, devolve HTTP `402 insufficient_balance` sem contactar o upstream.

Pernas com credencial própria e pernas pagas pela plataforma (`free`/`test`) dispensam a reserva; um cartão de recompensa correspondente também dispensa o portão e é consumido na liquidação. A reserva é criada depois de escolher a rota e antes da chamada upstream.

## Reservas e liquidação

1. O invoker calcula uma cotação e cria uma **reserva na carteira**. É uma reserva virtual: altera o saldo disponível (`saldo − reservado`), não o saldo em si, e não escreve transação.
2. A chamada upstream é executada.
3. A liquidação é idempotente por `request_id`; repeti-la devolve o valor existente.
4. O débito divide-se em `charged` e `unbilled`; `unbilled` fica como valor a receber da plataforma.
5. A carteira do utilizador é debitada com atualização condicional; a carteira da plataforma recebe uma transferência espelhada.
6. É escrito um lançamento `usage_charge` de partidas dobradas; o rendimento do produtor é creditado ao submetedor da credencial.
7. A cobertura por cartão de quota é registada como subsídio da plataforma.

A reserva tem TTL predefinido de 900 segundos. `Σreservado ≤ saldo` é imposto. Se o custo final exceder a reserva, a diferença fica em `unbilled_micros`; a resposta não falha depois do facto.

## Pagador e beneficiário

| Nível | Pagador | Beneficiário |
|---|---|---|
| Credencial própria (submissor = chamador) | — | — |
| `free`/`test` | Carteira da plataforma | Produtor; plataforma se não existir produtor |
| Normal | Carteira do utilizador | Produtor se a credencial for de outro utilizador; caso contrário, plataforma |

Uma chamada com credencial própria é gratuita: sem débito na carteira, sem rendimento do produtor e sem liquidação no livro. Produtor é o utilizador que submeteu a credencial upstream e não é o chamador.

## Fluxos da carteira

| Fluxo | Carteira do utilizador | Carteira da plataforma | Livro |
|---|---|---|---|
| Emissão de código | — | escrow reservado | capital → escrow de resgate |
| Uso de código | + valor | escrow libertado | escrow → carteira do utilizador |
| Recarga online liquidada | + (montante − recebíveis liquidados) | − (montante − recebíveis liquidados) | recebível em aberto → receita, depois compensação PSP → carteira |
| Ajuste de administrador | ± montante | ∓ montante | capital ↔ carteira |
| Débito de inferência | − cobrado | + cobrado | carteira → receita da plataforma |
| Rendimento do produtor | + custo | − custo | custo/subsídio → produtor |
| Valor não cobrado | sem alteração | — (livro de recebíveis separado) | recebível da plataforma → receita da plataforma |
| Pedido de levantamento | − montante | + montante | carteira → a pagar |
| Pagamento de levantamento | — | — | a pagar → compensação PSP |
| Rejeição de levantamento | + montante | − montante | a pagar → carteira |
| Injeção da plataforma | — | + montante | sem perna de partidas dobradas |

## Conservação

```text
Σ(carteiras dos utilizadores)
+ carteira da plataforma
+ escrow não utilizado
− Σ(injeções da plataforma)
≡ linha de base de conservação
```

`escrow não utilizado` é o valor não usado de códigos ativos. Desvio é um incidente financeiro de topo: o sistema reporta e **não reconcilia automaticamente**. A consola de reconciliação tem quatro secções: identidade, liquidação, conservação e reservas.

## Recargas, códigos e levantamentos

- **Recargas** são pedidos de pagamento: `pending → paid → settled`; `expired / canceled / failed` podem recuperar com um callback válido tardio. O montante é congelado na criação; o valor do callback é apenas comparado. As notificações são verificadas por assinatura antes de qualquer escrita de pedido ou carteira, e restringidas aos CIDRs de origem quando essa lista não está vazia; as tentativas rejeitadas ficam registadas no livro de tentativas.
- **Códigos de resgate** são emitidos contra escrow, usados até `max_uses`, e devolvem o escrow não usado quando desativados ou apagados.
- **Levantamentos** debitam o utilizador e movem fundos para uma conta a pagar. Pagamento e rejeição são ações financeiras separadas. Desativados por omissão.
- **Recargas estão desativadas por omissão** e exigem pelo menos um canal de pagamento configurado. Os canais CNY exigem também `payment_cny_per_usd_micros`; o gateway não chama serviços de câmbio externos.
- A emissão da plataforma é só para administradores e auditada. Pedidos de **1000 USD** ou mais exigem segunda aprovação; o limite diário acumulado por utilizador alvo é **10,000,000 USD**; reservas insuficientes da plataforma devolvem HTTP `400 platform_insufficient_backing`.

## Predefinições

| Definição | Valor |
|---|---|
| `topup_enabled` | false |
| `withdraw_enabled` | false |
| Intervalo de recarga | 5–1000 USD |
| TTL do pedido de recarga | 900 s |
| Máximo de pedidos pendentes por utilizador | 1 |
| `wallet_hold_enabled` | true |
| TTL da reserva | 900 s |
| Limite negativo da carteira da plataforma | 10,000 USD |
| Ajuste/emissão ≥ 1000 USD | exige segundo administrador financeiro |

## Implicações da migração

- A quota do utilizador é o saldo da carteira. Converta para USD e depois para micros.
- Um ajuste de 1000 USD ou mais devolve `202` e exige um segundo administrador financeiro. Para saldos maiores, divida, use códigos ou crie um segundo administrador na base de dados.
- A carteira da plataforma começa em zero com limite negativo de 10,000 USD. Se o total migrado exceder, injete fundos primeiro.
- O preço de escrita de cache não é configurável no payload público de criação/atualização nesta versão.
- Chaves de API, palavras-passe, subscrições e quotas por chave não são importáveis. Ver [Migrar do NewAPI](../migrate/newapi.md).

## Seguinte

- [Encaminhamento e failover](./routing.md)
- [Migrar do NewAPI](../migrate/newapi.md)
