# Gemini CLI quota: why it returns 403

Investigated 2026-12-18 on the maintainer's Windows PC (personal Google account, `oauth-personal`).

## Reproduce

1. Read `~/.gemini/oauth_creds.json`. The `access_token` expires about every hour.
2. Refresh it in memory with Gemini CLI's public OAuth client. The client ID and secret are both published in the gemini-cli source.
   - `POST https://oauth2.googleapis.com/token` with `grant_type=refresh_token`. This succeeds.
   - The response contains no new `refresh_token`, so the CLI's stored refresh token stays valid.
3. `POST https://cloudcode-pa.googleapis.com/v1internal:loadCodeAssist` returns 200, but:
   - there is no `currentTier`
   - there is no `cloudaicompanionProject`
   - `ineligibleTiers[0].reasonCode = "UNSUPPORTED_CLIENT"` with the message *"This client is no longer supported for Gemini Code Assist for individuals. … migrate to the Antigravity suite"*.
4. `POST …/v1internal:retrieveUserQuota` returns **403** because the account has no Code Assist project.

## Conclusion

The 403 is not an auth bug. Google has dropped Gemini CLI quota for "Gemini Code Assist for individuals" (free tier). Accounts on a paid Code Assist tier, or with a user-defined GCP project, still get quota buckets.

## What QuotaDeck does

- **Expired token**: the Gemini connector refreshes the access token **in memory only**. It never writes to `oauth_creds.json`. This is the one exception to the "never refresh CLI tokens" rule. It is safe because Google does not rotate the refresh token on this grant.
- **Unsupported client**: when `loadCodeAssist` reports `UNSUPPORTED_CLIENT` and there is no current tier, the card shows status `unsupported` with the message `error.gemini_unsupported_client`. The message suggests using the manual "Gemini app (Google AI Pro)" card or Antigravity.
- **Project but 403 on quota**: the card shows `error.gemini_forbidden`.
- **Antigravity connector**: deferred past v1. Antigravity's quota is only exposed through its locally running app.
