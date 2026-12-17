# OpenCode Go connector (experimental)

- **Source**: [slkiser/opencode-quota](https://github.com/slkiser/opencode-quota), file `src/lib/opencode-go.ts`. Checked 2026-12-18.
- **Endpoint**: `GET https://opencode.ai/zen/go/v1/usage` with `Authorization: Bearer <OpenCode Go API key>`.
- **Response**: `{ usage: { rolling | weekly | monthly: { status: "ok" | "rate-limited", percent: 0..100, resetsAt: ISO } } }`
  - `rolling` is the 5-hour window. Plan limits are $12 per 5 hours, $30 per week and $60 per month.
  - `rate-limited` means the window is exhausted, so the connector shows 100%.
- **403**: a body of `{ type: "error", error: { type: "EntitlementError" } }` means the account has no Go subscription.
- **Credentials**: the `opencode-go` entry in `~/.local/share/opencode/auth.json` (`opencode auth login opencode-go`), or a key stored in QuotaDeck under `opencode-go:default`.
- **Status**: not verified against a live account, because the maintainer's subscription has ended. The card is labelled "experimental". Reports from Go subscribers are welcome.
