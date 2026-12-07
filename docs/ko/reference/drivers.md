---
title: 내장 드라이버
description: 12개 자체 드라이버 crate(등록 이름 14개)의 프로토콜, 기본 Base URL, 카탈로그, 잔액 조회, 자격 증명 유형.
---

# 내장 드라이버

Hermes Router는 **12개 자체 드라이버 crate**를 제공하고 **14개 드라이버 이름**을 등록합니다. `agnes`와 `opencode`는 각각 두 개의 파사드를 가지며 기본 이름은 등록되지 않습니다.

- `agnes` → `agnes-intl`, `agnes-cn`
- `opencode` → `opencode-zen`, `opencode-go`

드라이버는 공급자 사실과 프로토콜만 선언하며 wire 구현은 `hermes-core`에 있습니다.

<DriverTable />

## 참고

- 모든 자체 드라이버는 API 키를 사용합니다. `ollama`는 비어 있어도 됩니다.
- `anthropic`과 `gemini`는 기본 엔드포인트를 가진 자체 드라이버입니다. 다른 호환 엔드포인트에는 `custom`을 사용합니다.
- `zai`는 실시간 카탈로그가 없습니다(`list_models=false`). 업스트림 모델을 직접 추가합니다.
- 업스트림 잔액 조회를 구현한 드라이버는 `deepseek`과 `openrouter`뿐입니다. 나머지는 `balance_unsupported`를 반환합니다.
- `ollama`는 셀프 호스팅이며 키는 비어 있어도 됩니다. Base URL은 직접 입력합니다.
- `custom`은 기본 Base URL이 없고 네 가지 프로토콜 레그를 모두 지원합니다.
- Base URL은 프로토콜별로 다릅니다. OpenAI 호환 Base는 보통 `/v1`로 끝나고, Anthropic과 Gemini는 인스턴스 루트에 자체 버전 경로를 붙입니다. 엔드포인트가 여러 개면 OpenAI를 먼저 둡니다.
- MiniMax 중국(`api.minimax.cn`), Moonshot 중국(`api.moonshot.cn`), Z.AI BigModel(`open.bigmodel.cn`)은 등록되어 있지만 기본 비활성입니다. 필요한 엔드포인트를 활성화하세요.

## 프로토콜 이름

| 이름 | Wire |
|---|---|
| `openai-completions` | OpenAI Chat Completions |
| `openai-responses` | OpenAI Responses |
| `anthropic-messages` | Anthropic Messages |
| `gemini` | Google Gemini `generateContent` |

입구 프로토콜이 공급자의 유효 프로토콜 집합에 있으면 네이티브로 중계됩니다. 없으면 변환이 켜진 경우 첫 번째 유효 프로토콜로 변환합니다. 표현할 수 없는 요청은 명시적으로 거부됩니다.

## 드라이버 추가

새 공급자 드라이버는 `rust/drivers/vendors/<name>`의 crate, `DriverManifest`와 등록, 5개 언어 `i18n.json`, workspace와 bundle 연결, 경계 규칙, 계약 테스트, 드라이버 집합 게이트 업데이트가 필요합니다. 전체 계약은 [`docs/DRIVERS.md`](https://github.com/lioisme/hermes-router/blob/main/docs/DRIVERS.md), 프로토콜 규칙은 [`docs/PROTOCOLS.md`](https://github.com/lioisme/hermes-router/blob/main/docs/PROTOCOLS.md)에 있습니다.

자체 드라이버가 없으면 `custom`을 사용합니다. 호환 Base URL과 프로토콜 레그를 지정하면 새 crate 없이 연결할 수 있습니다.

## 다음

- [API 표면](./api.md) — 엔드포인트와 자격 증명 생성.
- [NewAPI에서 마이그레이션](../migrate/newapi.md) — 기존 채널 유형 매핑.
