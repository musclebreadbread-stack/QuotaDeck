use super::oauth::*;

#[test]
fn s256_challenge_is_base64url_sha256_of_verifier() {
    // expected value computed independently with Python hashlib + urlsafe_b64encode (no padding)
    assert_eq!(challenge_for("dBjftJeZ4CVP-mJ92K9qpvrz0O5x8FVlOE9P4N7RdTc"), "nKT_kiD_mG2RqlAM5EVJ0-NUvdLZNJxNWXKNiDfKAsg");
}

#[test]
fn random_verifier_and_state_are_43_chars() {
    let p = new_pkce();
    assert_eq!(p.verifier.len(), 43);
    assert_eq!(p.state.len(), 43);
    assert_ne!(p.verifier, p.state);
}

#[test]
fn pasted_claude_code_hash_state_is_split_and_checked() {
    assert_eq!(read_pasted("abc123#STATE", "STATE").unwrap(), "abc123");
    assert!(read_pasted("abc123#OTHER", "STATE").is_err());
}

#[test]
fn pasted_redirect_url_yields_code_and_checks_state() {
    let url = "http://127.0.0.1:1455/auth/callback?code=xyz&state=S1";
    assert_eq!(read_pasted(url, "S1").unwrap(), "xyz");
    assert!(read_pasted(url, "S2").is_err());
    assert!(read_pasted("   ", "S1").is_err());
}

#[test]
fn authorize_url_carries_pkce_and_client() {
    let p = Pkce { verifier: "v".repeat(43), challenge: "C".into(), state: "S".into() };
    let u = authorize_url(&CLAUDE, &p);
    assert!(u.starts_with("https://claude.ai/oauth/authorize?"));
    assert!(u.contains("code_challenge=C") && u.contains("code_challenge_method=S256") && u.contains("state=S"));
    assert!(u.contains("scope=user%3Aprofile%20user%3Ainference"));
    let c = authorize_url(&CODEX, &p);
    assert!(c.starts_with("https://auth.openai.com/oauth/authorize?"));
    assert!(c.contains("originator=codex_cli_rs"));
}

#[test]
fn token_response_is_stored_with_absolute_expiry_and_codex_account_id() {
    // id_token payload: {"https://api.openai.com/auth":{"chatgpt_account_id":"acct-9"}}
    let id = format!("x.{}.y", b64url(br#"{"https://api.openai.com/auth":{"chatgpt_account_id":"acct-9"}}"#));
    let body = format!(r#"{{"access_token":"AT","refresh_token":"RT","expires_in":3600,"id_token":"{id}"}}"#);
    let t = parse_token(&body, 1_000, None).unwrap();
    assert_eq!((t.access.as_str(), t.refresh.as_str(), t.expires_at), ("AT", "RT", 1_000 + 3_600_000));
    assert_eq!(t.account_id.as_deref(), Some("acct-9"));
}

#[test]
fn refresh_keeps_old_refresh_token_when_none_is_returned() {
    let prev = Stored { access: "A".into(), refresh: "OLD".into(), expires_at: 0, account_id: Some("a".into()) };
    let t = parse_token(r#"{"access_token":"B","expires_in":60}"#, 0, Some(&prev)).unwrap();
    assert_eq!(t.refresh, "OLD");
    assert_eq!(t.account_id.as_deref(), Some("a"));
}

#[test]
fn refresh_happens_within_five_minutes_of_expiry_only() {
    let now = 10_000_000;
    assert!(needs_refresh(now + 4 * 60_000, now));
    assert!(!needs_refresh(now + 10 * 60_000, now));
}

#[test]
fn keyring_key_name_follows_the_convention() {
    assert_eq!(key_for("claude", "claude-1"), "oauth:claude:claude-1");
}
