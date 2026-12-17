//! Read-only parsers for CLI login files. These files are never written.
use super::{FetchError, ResolvedAuth};
use serde_json::Value;
use std::path::PathBuf;

fn parse(json: &str) -> Result<Value, FetchError> {
    serde_json::from_str(json).map_err(|_| FetchError::Malformed)
}

fn str_at(v: &Value, ptr: &str) -> Option<String> {
    v.pointer(ptr).and_then(|x| x.as_str()).map(str::to_string)
}

fn num_at(v: &Value, ptr: &str) -> Option<i64> {
    v.pointer(ptr).and_then(|x| x.as_f64()).map(|f| f as i64)
}

fn check_expiry(expires_at: Option<i64>, now: i64) -> Result<(), FetchError> {
    match expires_at {
        Some(t) if t <= now => Err(FetchError::Expired),
        _ => Ok(()),
    }
}

pub fn home_dir() -> PathBuf {
    std::env::var_os("USERPROFILE")
        .or_else(|| std::env::var_os("HOME"))
        .map(PathBuf::from)
        .unwrap_or_default()
}

pub fn read_file(path: &PathBuf) -> Result<String, FetchError> {
    std::fs::read_to_string(path).map_err(|_| FetchError::NoCredentials)
}

pub fn claude_path(config_dir: Option<&str>) -> PathBuf {
    match config_dir {
        Some(d) => PathBuf::from(d).join(".credentials.json"),
        None => home_dir().join(".claude").join(".credentials.json"),
    }
}
pub fn codex_path() -> PathBuf {
    match std::env::var_os("CODEX_HOME") {
        Some(d) => PathBuf::from(d).join("auth.json"),
        None => home_dir().join(".codex").join("auth.json"),
    }
}
pub fn gemini_path() -> PathBuf {
    home_dir().join(".gemini").join("oauth_creds.json")
}
pub fn opencode_path() -> PathBuf {
    home_dir().join(".local").join("share").join("opencode").join("auth.json")
}

pub fn parse_claude(json: &str, now: i64) -> Result<ResolvedAuth, FetchError> {
    let v = parse(json)?;
    let token = str_at(&v, "/claudeAiOauth/accessToken").ok_or(FetchError::Malformed)?;
    check_expiry(num_at(&v, "/claudeAiOauth/expiresAt"), now)?;
    Ok(ResolvedAuth {
        token: Some(token),
        account_id: None,
        account_hint: str_at(&v, "/claudeAiOauth/subscriptionType"),
    })
}

pub fn parse_codex(json: &str) -> Result<ResolvedAuth, FetchError> {
    let v = parse(json)?;
    let token = str_at(&v, "/tokens/access_token").ok_or(FetchError::Malformed)?;
    Ok(ResolvedAuth { token: Some(token), account_id: str_at(&v, "/tokens/account_id"), account_hint: None })
}

pub fn parse_gemini(json: &str, now: i64) -> Result<ResolvedAuth, FetchError> {
    let v = parse(json)?;
    let token = str_at(&v, "/access_token").ok_or(FetchError::Malformed)?;
    check_expiry(num_at(&v, "/expiry_date"), now)?;
    Ok(ResolvedAuth { token: Some(token), account_id: None, account_hint: None })
}

pub fn parse_opencode(json: &str, entry: &str, now: i64) -> Result<ResolvedAuth, FetchError> {
    let v = parse(json)?;
    let e = v.get(entry).ok_or(FetchError::NoCredentials)?;
    let token = match e.get("type").and_then(Value::as_str) {
        Some("api") => str_at(e, "/key"),
        Some("oauth") => {
            check_expiry(num_at(e, "/expires"), now)?;
            str_at(e, "/access")
        }
        _ => None,
    }
    .ok_or(FetchError::Malformed)?;
    Ok(ResolvedAuth { token: Some(token), account_id: str_at(e, "/accountId"), account_hint: None })
}
