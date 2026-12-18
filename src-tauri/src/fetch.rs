//! Authenticated HTTP on behalf of the webview. The token is inserted here and
//! only the response body goes back.
use crate::auth::{self, allowlist::check_url, AuthSource, FetchError};
use serde::{Deserialize, Serialize};
use std::time::Duration;
use tauri_plugin_http::reqwest;

#[derive(Debug, Deserialize)]
pub struct AuthFetchRequest {
    pub source: AuthSource,
    pub method: String,
    pub url: String,
    #[serde(default)]
    pub headers: Vec<(String, String)>,
    pub body: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct AuthFetchResponse {
    pub status: u16,
    pub body: String,
    pub account_hint: Option<String>,
}

#[tauri::command]
pub async fn auth_fetch(req: AuthFetchRequest) -> Result<AuthFetchResponse, FetchError> {
    check_url(&req.source, &req.url)?;
    let auth = match &req.source {
        AuthSource::GeminiCli => auth::ResolvedAuth {
            token: Some(auth::gemini_refresh::token(auth::now_ms()).await?),
            ..Default::default()
        },
        AuthSource::AppOauth { provider, account } => crate::oauth::token(provider, account, auth::now_ms()).await?,
        other => auth::resolve(other, auth::now_ms())?,
    };
    let headers = auth::resolve_headers(&req.headers, &auth)?;
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(15))
        .user_agent(concat!("QuotaDeck/", env!("CARGO_PKG_VERSION")))
        .build()
        .map_err(|e| FetchError::Network(e.to_string()))?;
    let method = reqwest::Method::from_bytes(req.method.as_bytes()).map_err(|_| FetchError::Malformed)?;
    let mut rb = client.request(method, &req.url);
    for (k, v) in headers {
        rb = rb.header(k, v);
    }
    if let Some(b) = req.body {
        rb = rb.body(b);
    }
    let resp = rb.send().await.map_err(|e| FetchError::Network(e.without_url().to_string()))?;
    let status = resp.status().as_u16();
    let body = resp.text().await.map_err(|e| FetchError::Network(e.to_string()))?;
    Ok(AuthFetchResponse { status, body, account_hint: auth.account_hint })
}

#[derive(Debug, Serialize)]
pub struct DetectedSource {
    pub source: AuthSource,
    pub ok: bool,
    pub error: Option<FetchError>,
    pub account_hint: Option<String>,
}

/// Which CLI logins exist on this machine (no secrets returned).
#[tauri::command]
pub fn detect_sources() -> Vec<DetectedSource> {
    let candidates = vec![
        AuthSource::ClaudeCli { config_dir: None },
        AuthSource::CodexCli,
        AuthSource::GeminiCli,
        AuthSource::OpencodeCli { entry: "opencode-go".into() },
        AuthSource::OpencodeCli { entry: "openrouter".into() },
    ];
    let now = auth::now_ms();
    candidates
        .into_iter()
        .map(|source| match auth::resolve(&source, now) {
            Ok(a) => DetectedSource { source, ok: true, error: None, account_hint: a.account_hint },
            Err(e) => DetectedSource { source, ok: false, error: Some(e), account_hint: None },
        })
        .collect()
}
