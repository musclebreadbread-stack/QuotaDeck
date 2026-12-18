# QuotaDeck

[![Release](https://img.shields.io/github/v/release/musclebreadbread-stack/QuotaDeck)](https://github.com/musclebreadbread-stack/QuotaDeck/releases/latest) [![Downloads](https://img.shields.io/github/downloads/musclebreadbread-stack/QuotaDeck/total)](https://github.com/musclebreadbread-stack/QuotaDeck/releases) [![CI](https://github.com/musclebreadbread-stack/QuotaDeck/actions/workflows/ci.yml/badge.svg)](https://github.com/musclebreadbread-stack/QuotaDeck/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[English](README.md) | [한국어](README.ko.md) | **日本語** | [简体中文](README.zh-CN.md)

**複数の AI プランの使用量と支払額を、ひとつのウィンドウで確認できます。**

QuotaDeck は、いくつもの AI ツールに同時に課金している人のための小さなデスクトップアプリです。サブスクリプションの上限、従量課金の残高、PC に残るトークン使用量を並べて表示するので、今日どのツールにまだ余裕があるか、今月いくらかかるかを月末前に把握できます。

> アプリの画面表示は現在、韓国語と英語に対応しています。日本語化は [#4](https://github.com/musclebreadbread-stack/QuotaDeck/issues/4) で協力者を募集しています。

![QuotaDeck(大レイアウト)](docs/screenshots/l.png)

## 表示される内容

| サービス | 表示内容 | 取得方法 |
|---|---|---|
| Claude (Pro / Max) | 5 時間セッション、週間上限、モデル別週間上限、追加利用額 | Claude Code のログイン、またはアプリ内サインイン |
| ChatGPT / Codex | 5 時間・週間の上限、クレジット | Codex CLI のログイン、またはアプリ内サインイン |
| Gemini CLI | モデル別リクエストクォータ | Gemini CLI のログイン([個人アカウントについての注意](docs/notes/gemini-403.md)) |
| OpenCode Go | ローリング・週間・月間の使用量 *(試験的)* | OpenCode のログイン |
| OpenRouter | クレジット残高とキーの使用量 | API キー、または OpenCode のログインから自動検出 |
| DeepSeek | 残高と、残高の変化から推定した利用額 | API キー |
| Ollama Cloud | 残高と含まれる利用枠 | API キー |
| その他 | 料金、請求日、リマインダー | 手動入力:ChatGPT、Gemini、Perplexity、Cursor、Copilot など |

さらに、Claude Code・Codex・Gemini CLI が PC に保存しているセッションログを読み取り、日別のトークン数とモデル別のコストを計算します。

## ひとつのウィンドウ、3 つのサイズ

ウィンドウの大きさを変えると、レイアウトも合わせて変わります。小さく固定されたポップアップではありません。

| 小 | 中 | 大 |
|---|---|---|
| ![小](docs/screenshots/s.png) | ![中](docs/screenshots/m.png) | ![大](docs/screenshots/l.png) |

- **小**:サービスごとに 1 行。画面の隅に置いておくのに向いています。
- **中**:ゲージとリセット時刻付きのカード。ドラッグで並べ替えできます。
- **大**:日別トークン使用量、モデル別コスト、上限の推移も表示します。

## 機能

- ペース表示:リセットまでの時間に対して、上限を速く使っているか余裕があるかを示します。
- 上限が 80%・95%(変更可)に達したとき、リセットされたとき、残高が少なくなったときに通知。おやすみ時間に対応。
- すべてのサブスクリプションの月額合計を、毎日更新される為替レートで好きな通貨に換算。
- 更新日の数日前に請求リマインダー。
- トレイアイコン、OS 起動時の自動起動、常に手前に表示。
- 更新間隔は 1〜30 分。PC から離れている間は自動で一時停止します。
- サンプルデータのデモモードで、何も接続せずに試せます。

## インストール

[Releases](https://github.com/musclebreadbread-stack/QuotaDeck/releases) からインストーラーをダウンロードしてください。主な対象は Windows 10/11 です。macOS・Linux 版も CI でビルドしていますが、テストは限定的です。

初回起動時に、PC 上の Claude Code・Codex・Gemini CLI・OpenCode のログインを探して自動で追加します。それ以外は **設定 → サービス** から追加します。

## 認証情報の扱い

QuotaDeck は、トークンが漏れる可能性のある場所にトークンを置かない設計になっています。

- トークンと API キーはアプリの Rust 側だけで扱い、画面(WebView)には渡しません。
- API キーとアプリ内サインインのセッションは OS の資格情報ストア(Windows 資格情報マネージャー、macOS キーチェーン、Linux の Secret Service)にのみ保存します。設定ファイルやデータベースには書き込みません。
- CLI のログインファイルは読み取るだけで、書き込みません。CLI のセッションには影響しません。
- 各サービスへのリクエストは、そのサービス自身の HTTPS ホストにだけ送れます。それ以外のホストへの送信は拒否します。
- テレメトリや分析はありません。ほかの通信は為替レート(frankfurter.dev)とこのリポジトリへの更新確認だけです。
- 推定値は推定と表示します。読み取れなかった値は推測で埋めず、読み取れなかったと表示します。

問題の報告は [SECURITY.md](SECURITY.md) をご覧ください。

## ソースからビルド

Node 20 以上、pnpm(バージョンは `package.json` の `packageManager` を参照)、Rust(stable)と、OS ごとの [Tauri の前提条件](https://tauri.app/start/prerequisites/) が必要です。

```bash
pnpm install
pnpm tauri dev          # アプリを起動
pnpm test               # TypeScript のテスト
cd src-tauri && cargo test
pnpm tauri build        # インストーラー:src-tauri/target/release/bundle
```

ブラウザで `http://localhost:1420/?demo` を開くと、バックエンドなしでサンプルデータの画面を確認できます。

## サービスの追加

サービスひとつは、リクエストと応答の読み方を書いた TypeScript ファイルひとつです。認証情報は Rust 側が扱います。手順は [CONTRIBUTING.md](CONTRIBUTING.md)(英語)で 4 ステップにまとめています。

## 提携について

QuotaDeck は独立したプロジェクトで、Anthropic、OpenAI、Google、OpenRouter、DeepSeek、Ollama、OpenCode とは関係ありません。一部のエンドポイントは公式 CLI が使っている非公開のもので、予告なく変わる可能性があります。

## ライセンス

[MIT](LICENSE)

使用量ページを 5 つも回る手間が省けたら、⭐ をひとつ付けてもらえると、ほかの人が QuotaDeck を見つけやすくなります。
