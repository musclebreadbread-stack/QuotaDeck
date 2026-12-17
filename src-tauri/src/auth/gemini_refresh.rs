//! In-memory refresh of Gemini CLI's access token. The refreshed token is
//! never written back to ~/.gemini/oauth_creds.json (see docs/notes/gemini-403.md).
use super::FetchError;
use std::sync::Mutex;

// Gemini CLI's public OAuth client (published in the gemini-cli source; installed-app clients are not secret).
const CLIENT_ID: &str = "681255809395-oo8ft2oprdrnp9e3aqf6av3hmdib135j.apps.googleusercontent.com";
const CLIENT_SECRET: &str = "REMOVED";
const TOKEN_URL: &str = "https://oauth2.googleapis.com/token";
const SKEW_MS: i64 = 60_000;

pub fn parse_token_response(json: &str, now: i64) -> Result<(String, i64), FetchError> {
    let v: serde_json::Value = serde_json::from_str(json).map_err(|_| FetchError::Malformed)?;
    let token = v.get("access_token").and_then(|t| t.as_str()).ok_or(FetchError::Expired)?;
    let secs = v.get("expires_in").and_then(|t| t.as_i64()).unwrap_or(3600);
    Ok((token.to_string(), now + secs * 1000))
}

#[derive(Default)]
pub struct Cache {
    entry: Option<(String, i64)>,
}

impl Cache {
    pub fn get(&self, now: i64) -> Option<String> {
        match &self.entry {
            Some((t, exp)) if now < exp - SKEW_MS => Some(t.clone()),
            _ => None,
        }
    }
    pub fn put(&mut self, token: String, expires_at: i64) {
        self.entry = Some((token, expires_at));
    }
}

static CACHE: Mutex<Cache> = Mutex::new(Cache { entry: None });

/// Return a usable Gemini access token, refreshing in memory if the file's token expired.
pub async fn token(now: i64) -> Result<String, FetchError> {
    use super::cli_files::{gemini_path, parse_gemini, read_file};
    let raw = read_file(&gemini_path())?;
    match parse_gemini(&raw, now) {
        Ok(a) => return a.token.ok_or(FetchError::Malformed),
        Err(FetchError::Expired) => {}
        Err(e) => return Err(e),
    }
    if let Some(t) = CACHE.lock().ok().and_then(|c| c.get(now)) {
        return Ok(t);
    }
    let v: serde_json::Value = serde_json::from_str(&raw).map_err(|_| FetchError::Malformed)?;
    let refresh = v.get("refresh_token").and_then(|t| t.as_str()).ok_or(FetchError::Expired)?;
    let client = tauri_plugin_http::reqwest::Client::new();
    let resp = client
        .post(TOKEN_URL)
        .form(&[("client_id", CLIENT_ID), ("client_secret", CLIENT_SECRET), ("refresh_token", refresh), ("grant_type", "refresh_token")])
        .send()
        .await
        .map_err(|e| FetchError::Network(e.without_url().to_string()))?;
    let body = resp.text().await.map_err(|e| FetchError::Network(e.to_string()))?;
    let (tok, exp) = parse_token_response(&body, now)?;
    if let Ok(mut c) = CACHE.lock() {
        c.put(tok.clone(), exp);
    }
    Ok(tok)
}
