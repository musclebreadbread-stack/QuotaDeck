# QuotaDeck

[![Release](https://img.shields.io/github/v/release/musclebreadbread-stack/QuotaDeck)](https://github.com/musclebreadbread-stack/QuotaDeck/releases/latest) [![Downloads](https://img.shields.io/github/downloads/musclebreadbread-stack/QuotaDeck/total)](https://github.com/musclebreadbread-stack/QuotaDeck/releases) [![CI](https://github.com/musclebreadbread-stack/QuotaDeck/actions/workflows/ci.yml/badge.svg)](https://github.com/musclebreadbread-stack/QuotaDeck/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

**English** | [한국어](README.ko.md) | [日本語](README.ja.md) | [简体中文](README.zh-CN.md)

**All of your AI plans in one window, so you can see how much you've used and what you're paying.**

QuotaDeck is a small desktop app for people who pay for several AI tools at once. It puts your subscription limits, pay-as-you-go balances and local token usage side by side, so you know which tool you can still lean on today and what the month will cost before it ends.

![QuotaDeck, large layout](docs/screenshots/l.png)

## What it shows

| Service | What you see | How it's read |
|---|---|---|
| Claude (Pro / Max) | 5-hour session, weekly limit, per-model weekly limits, extra usage spend | Your Claude Code login, or sign in from the app |
| ChatGPT / Codex | 5-hour and weekly limits, credits | Your Codex CLI login, or sign in from the app |
| Gemini CLI | Per-model request quota | Your Gemini CLI login (see [the note on personal accounts](docs/notes/gemini-403.md)) |
| OpenCode Go | Rolling, weekly and monthly usage *(experimental)* | Your OpenCode login |
| OpenRouter | Credit balance and key usage | API key, or found in your OpenCode login |
| DeepSeek | Balance, with spend estimated from balance changes | API key |
| Ollama Cloud | Balance and included allowance | API key |
| Anything else | Price, billing date and a reminder | Entered by you: ChatGPT, Gemini, Perplexity, Cursor, Copilot and more |

It also reads the session logs that Claude Code, Codex and Gemini CLI already keep on your computer and turns them into daily token counts and cost per model.

## One window, three sizes

Resize the window and the layout changes with it. There is no fixed tiny popup.

| Small | Medium | Large |
|---|---|---|
| ![small](docs/screenshots/s.png) | ![medium](docs/screenshots/m.png) | ![large](docs/screenshots/l.png) |

- **Small**: one line per service, for a corner of the screen.
- **Medium**: cards with gauges and reset times. Drag them to reorder.
- **Large**: adds daily token use, cost per model and limit trends.

## Features

- Pace indicator: tells you whether you're using a limit faster or slower than its reset window allows.
- Alerts when a limit crosses 80% or 95% (you choose), when it resets, and when a balance gets low. Quiet hours supported.
- Monthly total across every subscription, converted to your currency with daily exchange rates.
- Billing reminders a few days before each renewal.
- Tray icon, start with Windows, always on top, Korean and English.
- Refresh interval from 1 to 30 minutes. Pauses while you're away from the computer.
- Demo mode with sample data, so you can try it without connecting anything.

## Install

Download the installer from [Releases](https://github.com/musclebreadbread-stack/QuotaDeck/releases). Windows 10/11 is the main target. macOS and Linux builds are produced by CI but have had less testing.

On first launch QuotaDeck looks for Claude Code, Codex, Gemini CLI and OpenCode logins on your computer and adds what it finds. Everything else is added from **Settings → Services**.

## Your credentials

QuotaDeck was built so that it never needs to hold your tokens where they can leak.

- Tokens and API keys stay in the Rust side of the app. The interface never sees them.
- API keys and in-app sign-in sessions are stored in the OS credential store (Windows Credential Manager, macOS Keychain, Secret Service on Linux). Nothing is written to settings files or the database.
- CLI login files are only read, never written. Your CLI sessions are not touched.
- Each service may only be called on its own HTTPS hosts. A request to any other host is refused.
- No telemetry and no analytics. The only other requests are exchange rates (frankfurter.dev) and an update check against this repository.
- Estimated numbers are labelled as estimates. If a number can't be read, QuotaDeck shows that instead of guessing.

See [SECURITY.md](SECURITY.md) to report a problem.

## Build from source

You need Node 20+, pnpm (the version in `package.json` → `packageManager`) and Rust (stable), plus the [Tauri prerequisites](https://tauri.app/start/prerequisites/) for your OS.

```bash
pnpm install
pnpm tauri dev          # run the app
pnpm test               # TypeScript tests
cd src-tauri && cargo test
pnpm tauri build        # installer in src-tauri/target/release/bundle
```

Open `http://localhost:1420/?demo` in a browser to see the interface with sample data and no backend.

## Adding a service

Each service is one TypeScript file that describes a request and how to read the answer. Rust handles the credentials. [CONTRIBUTING.md](CONTRIBUTING.md) walks through it in four steps.

## Not affiliated

QuotaDeck is an independent project. It is not made by or affiliated with Anthropic, OpenAI, Google, OpenRouter, DeepSeek, Ollama or OpenCode. Some of the endpoints it reads are the same ones the official CLIs use and are not documented, so they can change without notice.

## License

[MIT](LICENSE)

If QuotaDeck saves you a trip through five usage pages, a ⭐ helps other people find it.
