# Security

QuotaDeck reads AI service credentials from your computer, so security problems matter more here than in most small apps.

## Reporting

Please report vulnerabilities privately through GitHub: **Security → Report a vulnerability** on this repository. Don't open a public issue. You should get a reply within a week.

## What counts

Anything that could let a token or API key leave the Rust side of the app, reach a host other than its own service, end up in a file, log or the webview, or be written to a CLI login file. Also anything that lets a web page or another process call QuotaDeck's commands.

## Design rules the code follows

- No command returns a secret to the webview. There is no `secret_get`.
- `auth_fetch` only sends a request after the URL passes an exact-host, HTTPS-only allowlist for that credential source.
- Secrets are stored only in the OS credential store under the service name `QuotaDeck`.
- CLI login files are opened read-only. Gemini access tokens are refreshed in memory only.
- In-app OAuth uses PKCE and checks the `state` value.
- No telemetry.

## Supported versions

Only the latest release gets fixes.
