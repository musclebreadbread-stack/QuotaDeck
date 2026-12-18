# QuotaDeck

[![Release](https://img.shields.io/github/v/release/musclebreadbread-stack/QuotaDeck)](https://github.com/musclebreadbread-stack/QuotaDeck/releases/latest) [![Downloads](https://img.shields.io/github/downloads/musclebreadbread-stack/QuotaDeck/total)](https://github.com/musclebreadbread-stack/QuotaDeck/releases) [![CI](https://github.com/musclebreadbread-stack/QuotaDeck/actions/workflows/ci.yml/badge.svg)](https://github.com/musclebreadbread-stack/QuotaDeck/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[English](README.md) | [한국어](README.ko.md) | [日本語](README.ja.md) | **简体中文**

**在一个窗口里查看所有 AI 订阅的用量和花费。**

QuotaDeck 是一个小巧的桌面应用,适合同时付费使用多个 AI 工具的人。它把订阅额度、按量付费余额和本机的 token 用量并排显示,让你知道今天哪个工具还能用,也能在月底前知道这个月要花多少钱。

> 应用界面目前只有韩语和英语。欢迎在 [#4](https://github.com/musclebreadbread-stack/QuotaDeck/issues/4) 参与中文翻译。

![QuotaDeck 大尺寸布局](docs/screenshots/l.png)

## 显示内容

| 服务 | 显示内容 | 读取方式 |
|---|---|---|
| Claude (Pro / Max) | 5 小时会话、每周额度、按模型的每周额度、额外用量花费 | Claude Code 的登录,或在应用内登录 |
| ChatGPT / Codex | 5 小时和每周额度、点数 | Codex CLI 的登录,或在应用内登录 |
| Gemini CLI | 按模型的请求配额 | Gemini CLI 的登录(见[个人账号说明](docs/notes/gemini-403.md)) |
| OpenCode Go | 滚动、每周和每月用量 *(实验性)* | OpenCode 的登录 |
| OpenRouter | 点数余额和密钥用量 | API 密钥,或从 OpenCode 登录中自动识别 |
| DeepSeek | 余额,以及根据余额变化估算的花费 | API 密钥 |
| Ollama Cloud | 余额和包含的额度 | API 密钥 |
| 其他服务 | 价格、扣费日和提醒 | 手动填写:ChatGPT、Gemini、Perplexity、Cursor、Copilot 等 |

它还会读取 Claude Code、Codex 和 Gemini CLI 在本机保存的会话日志,统计每天的 token 数和按模型的费用。

## 一个窗口,三种尺寸

调整窗口大小,布局会随之变化,不是固定的小弹窗。

| 小 | 中 | 大 |
|---|---|---|
| ![小](docs/screenshots/s.png) | ![中](docs/screenshots/m.png) | ![大](docs/screenshots/l.png) |

- **小**:每个服务一行,适合放在屏幕角落。
- **中**:带进度条和重置时间的卡片,可以拖动调整顺序。
- **大**:另外显示每日 token 用量、按模型的费用和额度变化趋势。

## 功能

- 速度提示:告诉你相对于重置周期,额度是用得太快还是还有余量。
- 额度达到 80% 或 95%(可调)、额度重置、余额不足时提醒,支持免打扰时段。
- 汇总所有订阅的月度费用,按每日汇率换算成你的货币。
- 每次续费前几天提醒扣费。
- 托盘图标、开机自启、窗口置顶。
- 刷新间隔 1 到 30 分钟,离开电脑时自动暂停。
- 演示模式使用示例数据,无需连接任何服务即可试用。

## 安装

从 [Releases](https://github.com/musclebreadbread-stack/QuotaDeck/releases) 下载安装包。主要支持 Windows 10/11;macOS 和 Linux 版本由 CI 构建,测试较少。

首次启动时,QuotaDeck 会查找本机上的 Claude Code、Codex、Gemini CLI 和 OpenCode 登录信息并自动添加。其他服务可在 **设置 → 服务** 中添加。

## 凭据安全

QuotaDeck 的设计原则是:不把 token 放在可能泄露的地方。

- token 和 API 密钥只在应用的 Rust 部分处理,不会传到界面(WebView)。
- API 密钥和应用内登录会话只保存在系统凭据存储中(Windows 凭据管理器、macOS 钥匙串、Linux Secret Service),不写入设置文件或数据库。
- CLI 登录文件只读不写,不会影响你的 CLI 会话。
- 每个服务的请求只能发往它自己的 HTTPS 主机,发往其他主机的请求会被拒绝。
- 没有遥测和统计。其他网络请求只有汇率(frankfurter.dev)和对本仓库的更新检查。
- 估算值会标明是估算。读不到的数值不会被猜测填充,而是显示无法读取。

如需报告安全问题,请参阅 [SECURITY.md](SECURITY.md)。

## 从源码构建

需要 Node 20 及以上、pnpm(版本见 `package.json` 中的 `packageManager`)、Rust(stable),以及对应系统的 [Tauri 前置条件](https://tauri.app/start/prerequisites/)。

```bash
pnpm install
pnpm tauri dev          # 运行应用
pnpm test               # TypeScript 测试
cd src-tauri && cargo test
pnpm tauri build        # 安装包位于 src-tauri/target/release/bundle
```

在浏览器中打开 `http://localhost:1420/?demo`,无需后端即可查看示例数据界面。

## 添加服务

每个服务就是一个 TypeScript 文件,描述请求以及如何解析返回结果,凭据由 Rust 部分处理。[CONTRIBUTING.md](CONTRIBUTING.md)(英文)用四个步骤说明了做法。

## 声明

QuotaDeck 是独立项目,与 Anthropic、OpenAI、Google、OpenRouter、DeepSeek、Ollama、OpenCode 均无关联。部分接口是官方 CLI 使用的未公开接口,可能随时变化。

## 许可证

[MIT](LICENSE)

如果 QuotaDeck 帮你省去了在五个用量页面之间来回切换的麻烦,点一个 ⭐ 能帮助更多人发现它。
