# QuotaDeck

[![Release](https://img.shields.io/github/v/release/musclebreadbread-stack/QuotaDeck)](https://github.com/musclebreadbread-stack/QuotaDeck/releases/latest) [![Downloads](https://img.shields.io/github/downloads/musclebreadbread-stack/QuotaDeck/total)](https://github.com/musclebreadbread-stack/QuotaDeck/releases) [![CI](https://github.com/musclebreadbread-stack/QuotaDeck/actions/workflows/ci.yml/badge.svg)](https://github.com/musclebreadbread-stack/QuotaDeck/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[English](README.md) | **한국어** | [日本語](README.ja.md) | [简体中文](README.zh-CN.md)

**여러 AI 요금제의 사용량과 비용을 한 화면에서 확인하는 데스크톱 앱**

AI 도구를 여러 개 구독하고 있다면, 오늘 어떤 도구를 더 쓸 수 있는지, 이번 달 비용이 얼마인지 매번 각 사이트에 들어가 확인해야 합니다. QuotaDeck은 구독 한도, 종량제 잔액, 내 PC에 남은 토큰 사용 기록을 한 창에 모아 보여줍니다.

![QuotaDeck 큰 화면](docs/screenshots/l-ko.png)

## 보여주는 정보

| 서비스 | 표시 내용 | 읽는 방법 |
|---|---|---|
| Claude (Pro / Max) | 5시간 세션, 주간 한도, 모델별 주간 한도, 추가 사용 금액 | Claude Code 로그인 또는 앱 내 로그인 |
| ChatGPT / Codex | 5시간·주간 한도, 크레딧 | Codex CLI 로그인 또는 앱 내 로그인 |
| Gemini CLI | 모델별 요청 한도 | Gemini CLI 로그인 ([개인 계정 관련 안내](docs/notes/gemini-403.md)) |
| OpenCode Go | 롤링·주간·월간 사용량 *(실험적)* | OpenCode 로그인 |
| OpenRouter | 크레딧 잔액, 키 사용량 | API 키 또는 OpenCode 로그인에서 자동 인식 |
| DeepSeek | 잔액, 잔액 변화로 추정한 사용 금액 | API 키 |
| Ollama Cloud | 잔액, 포함 사용량 | API 키 |
| 그 밖의 구독 | 가격, 결제일, 결제 알림 | 직접 입력: ChatGPT, Gemini, Perplexity, Cursor, Copilot 등 |

Claude Code, Codex, Gemini CLI가 PC에 남기는 세션 로그를 읽어 일별 토큰 사용량과 모델별 비용도 계산합니다.

## 창 크기에 따라 바뀌는 화면

| 작게 | 중간 | 크게 |
|---|---|---|
| ![작게](docs/screenshots/s-ko.png) | ![중간](docs/screenshots/m-ko.png) | ![크게](docs/screenshots/l-ko.png) |

- **작게**: 서비스마다 한 줄. 화면 구석에 띄워 두기 좋습니다.
- **중간**: 게이지와 리셋 시각이 있는 카드. 끌어서 순서를 바꿀 수 있습니다.
- **크게**: 일별 토큰 사용량, 모델별 비용, 한도 추이까지 표시합니다.

## 기능

- 페이스 표시: 리셋 주기에 비해 한도를 빠르게 쓰는지 여유 있게 쓰는지 알려줍니다.
- 한도 80%·95% 도달(직접 설정), 리셋, 잔액 부족 알림. 방해 금지 시간 지원.
- 모든 구독의 월 합계를 매일 갱신되는 환율로 원화 등 원하는 통화로 표시.
- 갱신일 며칠 전 결제 알림.
- 트레이 아이콘, Windows 시작 시 실행, 항상 위, 한국어·영어.
- 새로고침 주기 1~30분. 자리를 비우면 자동으로 멈춥니다.
- 데모 모드: 아무것도 연결하지 않고 샘플 데이터로 사용해 볼 수 있습니다.

## 설치

[Releases](https://github.com/musclebreadbread-stack/QuotaDeck/releases)에서 설치 파일을 내려받으세요. Windows 10/11을 기준으로 개발했고, macOS·Linux 빌드도 CI에서 만들지만 테스트는 덜 되어 있습니다.

처음 실행하면 PC에 있는 Claude Code, Codex, Gemini CLI, OpenCode 로그인을 찾아 자동으로 추가합니다. 나머지는 **설정 → 서비스**에서 추가합니다.

## 로그인 정보 보호

- 토큰과 API 키는 앱의 Rust 영역에만 있고, 화면(웹뷰)에는 전달되지 않습니다.
- API 키와 앱 내 로그인 세션은 OS 자격 증명 저장소(Windows 자격 증명 관리자, macOS 키체인, Linux Secret Service)에만 저장합니다. 설정 파일이나 데이터베이스에는 저장하지 않습니다.
- CLI 로그인 파일은 읽기만 하고 절대 수정하지 않습니다.
- 각 서비스는 자기 HTTPS 주소로만 요청할 수 있고, 다른 주소로 가는 요청은 거부됩니다.
- 사용 통계를 수집하지 않습니다. 그 밖의 요청은 환율(frankfurter.dev)과 이 저장소의 업데이트 확인뿐입니다.
- 추정값은 추정이라고 표시합니다. 읽지 못한 값은 지어내지 않고 읽지 못했다고 표시합니다.

## 직접 빌드

Node 20 이상, pnpm(버전은 `package.json`의 `packageManager` 참고), Rust(stable)와 운영체제별 [Tauri 준비 사항](https://tauri.app/start/prerequisites/)이 필요합니다.

```bash
pnpm install
pnpm tauri dev          # 앱 실행
pnpm test               # TypeScript 테스트
cd src-tauri && cargo test
pnpm tauri build        # 설치 파일: src-tauri/target/release/bundle
```

## 서비스 추가

서비스 하나는 요청과 응답 해석을 담은 TypeScript 파일 하나입니다. 자세한 방법은 [CONTRIBUTING.md](CONTRIBUTING.md)를 보세요.

## 안내

QuotaDeck은 개인 오픈소스 프로젝트이며 Anthropic, OpenAI, Google, OpenRouter, DeepSeek, Ollama, OpenCode와 관련이 없습니다. 일부 API는 공식 CLI가 쓰는 비공개 주소라 예고 없이 바뀔 수 있습니다.

## 라이선스

[MIT](LICENSE)

사용량 페이지 다섯 곳을 돌아다니는 수고를 덜었다면, ⭐ 하나가 다른 사람이 QuotaDeck을 찾는 데 도움이 됩니다.
