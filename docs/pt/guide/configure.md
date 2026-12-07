---
title: Configuração
description: Precedência da configuração, flags da CLI, variáveis de ambiente não secretas, o diretório de dados, endpoints de saúde e definições que residem na consola.
---

# Configuração

O Hermes Router lê a configuração por uma única ordem:

**Argumentos da CLI > variáveis de ambiente > ficheiro de configuração (`--config`) > predefinições.**

O ficheiro de configuração é JSON com `jwt_secret` e `channel_secret` opcionais; as variáveis de ambiente prevalecem. Um ficheiro em falta não é um erro. A maioria das definições operacionais também pode ser alterada em tempo de execução na consola; essas residem na base de dados e entram em vigor sem reinício onde a implementação o permite.

## CLI

| Flag | Significado |
|---|---|
| `--db <path>` | Caminho da base de dados SQLite. Predefinição: `hermes-router.db` no diretório de trabalho. |
| `--config <path>` | Ficheiro de configuração opcional. |
| `--bind <addr>` | Endereço de escuta. Predefinição: `0.0.0.0`. |
| `--port <port>` | Porta de escuta. Predefinição: `2017`. |
| `--public-base-url <url>` | Origem pública usada em ligações e callbacks. Vazio significa derivar do anfitrião do pedido. |
| `--trusted-proxy <cidr>` | CIDR do proxy inverso de confiança. Repetível; cada flag acrescenta. O loopback é sempre de confiança. |
| `migrate` | Subcomando de migração de esquema offline. |

```bash
./hermes-router --db /data/hermes-router.db --bind 127.0.0.1 --port 2017
./hermes-router migrate --db /data/hermes-router.db
```

## Variáveis de ambiente

Estas são as chaves importantes para uma implementação normal. A lista completa, com comentários, está no `.env.example` do repositório.

| Variável | Predefinição | Notas |
|---|---|---|
| `DATABASE_URL` | `hermes-router.db` | Caminho do ficheiro SQLite. |
| `BIND_ADDR` | `0.0.0.0` | Endereço de escuta. |
| `PORT` | `2017` | Porta de escuta. |
| `HERMES_ROUTER_ENV` | `dev` | `production` define cookies `Secure` e ativa a guarda de bifurcação de dados; os registos configuram-se à parte. |
| `HERMES_ROUTER_DEPLOYMENT_ROLE` | `standalone` | `standalone`, `staging` ou `test-replica`; `/ready` expõe o valor. |
| `HERMES_ROUTER_PUBLIC_BASE_URL` | vazio | Origem externa; valores inválidos falham no arranque. |
| `HERMES_ROUTER_TRUSTED_PROXIES` | vazio | CIDRs separados por vírgulas. |
| `HERMES_ROUTER_CHANNEL_SECRET` | automático | Chave mestra para credenciais upstream e texto cifrado de pagamentos e correio. Vazio: gera `hermes-router.secret`. |
| `JWT_SECRET` | automático | Chave de assinatura HS256. Vazio: gera `hermes-router.jwt-secret`. |
| `JWT_SECRET_OLD` | vazio | Chave JWT anterior aceite para tokens de acesso durante a rotação; os tokens de atualização exigem a chave atual. |
| `DB_MAX_CONNECTIONS` | `8` | Pool de ligações SQLite. |
| `HERMES_ROUTER_DB_BUSY_TIMEOUT_MS` | `10000` | Espera pelo escritor único. |
| `HERMES_ROUTER_METRICS_TOKEN` | vazio | Token Bearer para `/metrics` remoto; vazio significa apenas loopback. |
| `HERMES_ROUTER_LOG_FORMAT` | text | `json` para registos estruturados. |
| `HERMES_ROUTER_LOG_DIR` | vazio | Diretório de registos com rotação diária; vazio significa apenas stdout. |
| `STATIC_DIR` | vazio | Servir a consola a partir de um diretório do sistema de ficheiros em vez da cópia incorporada. |
| `RUST_LOG` | `info` | Filtro de tracing. |
| `MIMALLOC_PURGE_DELAY` | — | `0` devolve memória prontamente; útil para um RSS previsível. |

::: danger Os segredos ficam no diretório de dados
`HERMES_ROUTER_CHANNEL_SECRET` e `JWT_SECRET` não são recuperáveis a partir da base de dados. Faça uma cópia de segurança de `hermes-router.secret` e `hermes-router.jwt-secret` juntamente com a base de dados. Um restauro sem a chave mestra deixa as credenciais upstream indecifráveis.
:::

## Exemplo de precedência

```bash
# ambiente diz 2018; CLI diz 2019.
PORT=2018 ./hermes-router --port 2019
# listens on 2019
```

## Diretório de dados

| Ficheiro | Finalidade |
|---|---|
| `hermes-router.db` | Base de dados SQLite (modo WAL). |
| `hermes-router.db-wal`, `-shm` | Ficheiros WAL e de memória partilhada. |
| `hermes-router.secret` | Chave mestra para o texto cifrado de credenciais, pagamentos e correio. |
| `hermes-router.jwt-secret` | Chave de assinatura JWT. |
| `hermes-router.installed` | Marcador de instalação; torna a inicialização idempotente. |
| `{db}.lock` | Lease de ficheiro de instância única. |
| `{db}.pending-restore` | Base de dados carregada à espera de um reinício. |

Não trate este diretório como uma cache. Eliminá-lo remove a instalação, os utilizadores, o livro-razão e a capacidade de desencriptar credenciais.

## Saúde e observabilidade

| Endpoint | Autenticação | Significado |
|---|---|---|
| `GET /health` | nenhuma | Vivacidade; devolve sempre 200 e reporta a versão, o papel da implementação e o número de provedores ativos (`-1` se a consulta falhar). |
| `GET /ready` | nenhuma | Ida e volta real à base de dados; `503` quando a base de dados não está disponível ou está ocupada. Reporta também a degradação do segredo mestra. |
| `GET /metrics` | loopback ou token | Formato de texto Prometheus. |
| `GET /api/v1/public/config` | nenhuma | Interruptores de funcionalidades públicos. |

A prontidão é o endpoint a colocar numa verificação de contentor ou de balanceador de carga. A vivacidade continua a devolver 200 mesmo quando a consulta de provedores falha, para que um soluço da base de dados não reinicie um processo que consegue recuperar.

## Definições que residem na consola

As definições de tempo de execução são guardadas na base de dados e editadas em **Definições do sistema**. Exemplos: interruptores de registo, política de nomes de utilizador, `max_api_keys_per_user`, `models_public`, conversão de protocolos, interruptores de pagamento e levantamento, intervalos de sincronização de preços/catálogo e CIDRs de proxies de confiança. A exposição de métricas é uma definição de processo (`HERMES_ROUTER_METRICS_TOKEN`), não da consola.

A consola é a fonte de verdade para estes valores; as variáveis de ambiente são definições de arranque e de nível de processo. Quando uma definição é alterada na consola, não fixe também uma variável de ambiente conflituosa esperando que o ambiente prevaleça — o valor de nível de processo é lido no arranque, enquanto a definição de tempo de execução é lida por pedido.

## Seguinte

- [Ligar um cliente](./clients.md) — URL base e cabeçalhos para cada SDK.
- [Operar e monitorizar](./operate.md) — cópias de segurança, migrações e a lista de verificação de monitorização.
