# Contributing

Thanks for helping. The most useful contributions are new services, fixes when a service changes its response, and translations.

## Setup

```bash
pnpm install
pnpm test                    # TypeScript tests (Vitest)
cd src-tauri && cargo test   # Rust tests
pnpm tauri dev               # run the app
```

`http://localhost:1420/?demo` shows the interface with sample data in a normal browser.

## Add a service in four steps

A service is one TypeScript file. It says which request to send and how to read the answer. It never sees a token: the Rust side fills in `{{token}}` and only sends the request to hosts on that service's allowlist.

### 1. Write the provider

Create `src/providers/<id>.ts`. A pay-as-you-go balance API looks like this (from `deepseek.ts`):

```ts
export const deepseekProvider: ProviderDef = {
  id: "deepseek",
  kind: "payg",
  displayName: { ko: "DeepSeek", en: "DeepSeek" },
  minIntervalSec: 300,
  defaultAuth: { type: "keyring", key: "deepseek:default" },
  request: () => [{
    source: { type: "none" }, method: "GET", url: "https://api.deepseek.com/user/balance",
    headers: [["Authorization", "Bearer {{token}}"]],
  }],
  parse([res], { now, account }) {
    const first = obj(arr(obj(parseBody(res.body)).balance_infos)[0]);
    return {
      providerId: "deepseek", accountId: account.id, status: "ok", fetchedAt: now.toISOString(),
      balance: { amount: num(first.total_balance), currency: optStr(first.currency) ?? "USD" },
    };
  },
};
```

Use the guards in `guard.ts` (`obj`, `arr`, `num`, `optStr`…) instead of casting. If the response shape changes, they throw, and the card says the format changed instead of showing a wrong number. Never fill a missing value with a guess. If a number is estimated, set `estimated: true`.

Usage limits go in `windows` (`usedPct` 0–100, `resetsAt` ISO time, `windowSec`). Balances go in `balance`, spend in `spend`.

### 2. Allow its host

Add the service's hosts to `hosts_for_service` in `src-tauri/src/auth/allowlist.rs`. Use exact host names, HTTPS only. Add a test in `src-tauri/src/auth/tests.rs` that a host outside the list is refused.

### 3. Register it and add tests

Add the provider to `ALL_PROVIDERS` in `src/providers/index.ts`. Put a redacted real response in `src/providers/__fixtures__/` and test it with `runProvider` from `testkit.ts`: one test for a normal response, one for a changed shape (expects `error.unexpected_response`), and one for each error status the service documents.

Remove account ids, emails and anything else personal from fixtures before committing.

### 4. Name it in both languages

Add any new message keys to `src/locales/en.json` and `src/locales/ko.json`. A test fails if the two files don't have the same keys.

## Pull requests

- Run `pnpm test`, `pnpm exec tsc --noEmit` and `cargo test` before opening one.
- Keep changes small and focused. One service per pull request.
- Don't add telemetry, analytics or calls to any host the feature doesn't need.

## Translations

Copy `src/locales/en.json` to a new language code, translate the values, and add the language to `src/i18n.ts` and the language picker in settings.
