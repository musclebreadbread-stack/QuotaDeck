use super::allowlist::check_url;
use super::cli_files::{parse_claude, parse_codex, parse_gemini, parse_opencode};
use super::{resolve_headers, AuthSource, FetchError, ResolvedAuth};

const CLAUDE: &str = include_str!("../../tests/fixtures/claude_credentials.json");
const CODEX: &str = include_str!("../../tests/fixtures/codex_auth.json");
const GEMINI: &str = include_str!("../../tests/fixtures/gemini_oauth.json");
const OPENCODE: &str = include_str!("../../tests/fixtures/opencode_auth.json");
const NOW: i64 = 1_797_551_100_000; // 2026-12-17

#[test]
fn claude_credentials_yield_token_and_plan_hint() {
    let r = parse_claude(CLAUDE, NOW).unwrap();
    assert_eq!(r.token.as_deref(), Some("sk-ant-oat01-FAKE"));
    assert_eq!(r.account_hint.as_deref(), Some("max"));
}

#[test]
fn claude_missing_field_is_malformed() {
    assert_eq!(parse_claude(r#"{"claudeAiOauth":{}}"#, NOW).unwrap_err(), FetchError::Malformed);
    assert_eq!(parse_claude("not json", NOW).unwrap_err(), FetchError::Malformed);
}

#[test]
fn claude_past_expiry_is_expired() {
    let past = CLAUDE.replace("1800000000000", "1700000000000");
    assert_eq!(parse_claude(&past, NOW).unwrap_err(), FetchError::Expired);
}

#[test]
fn codex_yields_token_and_account_id() {
    let r = parse_codex(CODEX).unwrap();
    assert_eq!(r.token.as_deref(), Some("FAKE_CODEX_ACCESS"));
    assert_eq!(r.account_id.as_deref(), Some("acct-fake-123"));
}

#[test]
fn gemini_yields_token_until_expiry() {
    assert_eq!(parse_gemini(GEMINI, NOW).unwrap().token.as_deref(), Some("ya29.FAKE"));
    let past = GEMINI.replace("1800000000000", "1700000000000");
    assert_eq!(parse_gemini(&past, NOW).unwrap_err(), FetchError::Expired);
}

#[test]
fn opencode_entries_resolve_api_keys_and_reject_expired_oauth() {
    assert_eq!(parse_opencode(OPENCODE, "openrouter", NOW).unwrap().token.as_deref(), Some("sk-or-v1-FAKE"));
    assert_eq!(parse_opencode(OPENCODE, "openai", NOW).unwrap_err(), FetchError::Expired);
    assert_eq!(parse_opencode(OPENCODE, "nope", NOW).unwrap_err(), FetchError::NoCredentials);
}

#[test]
fn headers_get_token_and_account_substituted() {
    let auth = ResolvedAuth { token: Some("T".into()), account_id: Some("A".into()), account_hint: None };
    let h = resolve_headers(
        &[("Authorization".into(), "Bearer {{token}}".into()), ("X-Acct".into(), "{{account_id}}".into())],
        &auth,
    )
    .unwrap();
    assert_eq!(h, vec![("Authorization".into(), "Bearer T".into()), ("X-Acct".into(), "A".into())]);
}

#[test]
fn placeholder_without_value_is_no_credentials() {
    let auth = ResolvedAuth { token: None, account_id: None, account_hint: None };
    assert_eq!(
        resolve_headers(&[("Authorization".into(), "Bearer {{token}}".into())], &auth).unwrap_err(),
        FetchError::NoCredentials
    );
}

#[test]
fn claude_token_cannot_go_to_foreign_host() {
    let src = AuthSource::ClaudeCli { config_dir: None };
    assert_eq!(check_url(&src, "https://evil.com/x").unwrap_err(), FetchError::HostNotAllowed);
    assert!(check_url(&src, "https://api.anthropic.com/api/oauth/usage").is_ok());
}

#[test]
fn keyring_prefix_decides_host() {
    let src = AuthSource::Keyring { key: "openrouter:default".into() };
    assert!(check_url(&src, "https://openrouter.ai/api/v1/key").is_ok());
    assert_eq!(check_url(&src, "https://ollama.com/api/balance").unwrap_err(), FetchError::HostNotAllowed);
    let unknown = AuthSource::Keyring { key: "mystery:default".into() };
    assert_eq!(check_url(&unknown, "https://openrouter.ai/").unwrap_err(), FetchError::HostNotAllowed);
}

#[test]
fn opencode_entry_decides_host() {
    let src = AuthSource::OpencodeCli { entry: "openrouter".into() };
    assert!(check_url(&src, "https://openrouter.ai/api/v1/key").is_ok());
    assert_eq!(check_url(&src, "https://opencode.ai/x").unwrap_err(), FetchError::HostNotAllowed);
}

#[test]
fn plain_http_is_always_rejected() {
    let src = AuthSource::CodexCli;
    assert_eq!(check_url(&src, "http://chatgpt.com/backend-api/wham/usage").unwrap_err(), FetchError::HostNotAllowed);
}

#[test]
fn subdomain_lookalikes_are_rejected() {
    let src = AuthSource::CodexCli;
    assert_eq!(check_url(&src, "https://chatgpt.com.evil.io/x").unwrap_err(), FetchError::HostNotAllowed);
}

#[test]
fn google_token_response_yields_token_and_absolute_expiry() {
    use super::gemini_refresh::parse_token_response;
    let (tok, exp) = parse_token_response(r#"{"access_token":"ya29.NEW","expires_in":3599,"token_type":"Bearer"}"#, NOW).unwrap();
    assert_eq!(tok, "ya29.NEW");
    assert_eq!(exp, NOW + 3_599_000);
    assert_eq!(parse_token_response(r#"{"error":"invalid_grant"}"#, NOW).unwrap_err(), FetchError::Expired);
}

#[test]
fn refresh_cache_is_used_until_one_minute_before_expiry() {
    use super::gemini_refresh::Cache;
    let mut c = Cache::default();
    assert!(c.get(NOW).is_none());
    c.put("T".into(), NOW + 120_000);
    assert_eq!(c.get(NOW).as_deref(), Some("T"));
    assert!(c.get(NOW + 61_000).is_none());
}
