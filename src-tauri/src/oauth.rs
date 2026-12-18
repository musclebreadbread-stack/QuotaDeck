//! App-owned OAuth sessions (PKCE) for Claude and Codex, separate from the CLI logins:
//! refreshing these tokens never signs the CLI out.
//! Client ids, URLs and parameters follow vabs/ai-usage packages/providers/src/{claude,codex}.ts
//! at commit 773ab08 (undocumented public CLI clients).
use crate::auth::{FetchError, ResolvedAuth};
use base64::Engine;
use serde_json::Value;
use sha2::Digest;
use std::collections::HashMap;
use std::sync::Mutex;

#[derive(PartialEq)]
enum Body {
    Json,
    Form,
}

pub struct ProviderOauth {
    authorize_url: &'static str,
    token_url: &'static str,
    client_id: &'static str,
    redirect_uri: &'static str,
    scopes: &'static str,
    extra: &'static [(&'static str, &'static str)],
    exchange_body: Body,
    send_state_on_exchange: bool,
}

pub static CLAUDE: ProviderOauth = ProviderOauth {
    authorize_url: "https://claude.ai/oauth/authorize",
    token_url: "https://platform.claude.com/v1/oauth/token",
    client_id: "9d1c250a-e61b-44d9-88ed-5944d1962f5e",
    redirect_uri: "https://platform.claude.com/oauth/code/callback",
    scopes: "user:profile user:inference",
    extra: &[("code", "true")],
    exchange_body: Body::Json,
    send_state_on_exchange: true,
};

pub static CODEX: ProviderOauth = ProviderOauth {
    authorize_url: "https://auth.openai.com/oauth/authorize",
    token_url: "https://auth.openai.com/oauth/token",
    client_id: "app_EMoamEEZ73f0CkXaXp7hrann",
    // registered loopback redirect; nothing listens there, the user pastes the URL
    redirect_uri: "http://127.0.0.1:1455/auth/callback",
    scopes: "openid profile email offline_access",
    extra: &[("id_token_add_organizations", "true"), ("codex_cli_simplified_flow", "true"), ("originator", "codex_cli_rs")],
    exchange_body: Body::Form,
    send_state_on_exchange: false,
};

fn config(provider: &str) -> Result<&'static ProviderOauth, String> {
    match provider {
        "claude" => Ok(&CLAUDE),
        "codex" => Ok(&CODEX),
        _ => Err(format!("no app login for {provider}")),
    }
}

pub struct Pkce {
    pub verifier: String,
    pub challenge: String,
    pub state: String,
}

#[derive(Clone, serde::Serialize, serde::Deserialize)]
pub struct Stored {
    pub access: String,
    pub refresh: String,
    pub expires_at: i64,
    pub account_id: Option<String>,
}

pub fn b64url(b: &[u8]) -> String {
    base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(b)
}

pub fn challenge_for(verifier: &str) -> String {
    b64url(&sha2::Sha256::digest(verifier.as_bytes()))
}

pub fn new_pkce() -> Pkce {
    let v: [u8; 32] = rand::random();
    let s: [u8; 32] = rand::random();
    let verifier = b64url(&v);
    Pkce { challenge: challenge_for(&verifier), verifier, state: b64url(&s) }
}

/// Accepts Claude's `code#state` or a full redirect URL copied from the address bar.
pub fn read_pasted(pasted: &str, expected_state: &str) -> Result<String, String> {
    let input = pasted.trim();
    if input.is_empty() {
        return Err("empty".into());
    }
    let (code, state) = if input.starts_with("http") {
        let u = url::Url::parse(input).map_err(|_| "not a URL".to_string())?;
        let get = |k: &str| u.query_pairs().find(|(n, _)| n == k).map(|(_, v)| v.to_string());
        (get("code").ok_or("no code in URL")?, get("state"))
    } else {
        let mut parts = input.splitn(2, '#');
        (parts.next().unwrap_or_default().to_string(), parts.next().map(str::to_string))
    };
    if let Some(s) = state {
        if s != expected_state {
            return Err("state mismatch".into());
        }
    }
    if code.is_empty() {
        return Err("no code".into());
    }
    Ok(code)
}

pub fn authorize_url(c: &ProviderOauth, p: &Pkce) -> String {
    let mut q = url::form_urlencoded::Serializer::new(String::new());
    for (k, v) in c.extra {
        q.append_pair(k, v);
    }
    q.append_pair("response_type", "code")
        .append_pair("client_id", c.client_id)
        .append_pair("redirect_uri", c.redirect_uri)
        .append_pair("scope", c.scopes)
        .append_pair("code_challenge", &p.challenge)
        .append_pair("code_challenge_method", "S256")
        .append_pair("state", &p.state);
    // space as %20, like the CLI clients (claude.ai rejects '+')
    format!("{}?{}", c.authorize_url, q.finish().replace('+', "%20"))
}

fn jwt_account_id(id_token: &str) -> Option<String> {
    let payload = id_token.split('.').nth(1)?;
    let bytes = base64::engine::general_purpose::URL_SAFE_NO_PAD.decode(payload.trim_end_matches('=')).ok()?;
    let v: Value = serde_json::from_slice(&bytes).ok()?;
    v.pointer("/https:~1~1api.openai.com~1auth/chatgpt_account_id").and_then(Value::as_str).map(str::to_string)
}

pub fn parse_token(body: &str, now: i64, prev: Option<&Stored>) -> Result<Stored, String> {
    let v: Value = serde_json::from_str(body).map_err(|_| "token response is not JSON".to_string())?;
    let access = v.get("access_token").and_then(Value::as_str).ok_or("no access_token")?.to_string();
    let refresh = v.get("refresh_token").and_then(Value::as_str).map(str::to_string)
        .or_else(|| prev.map(|p| p.refresh.clone())).unwrap_or_default();
    let secs = v.get("expires_in").and_then(Value::as_i64).unwrap_or(3600);
    let account_id = v.get("id_token").and_then(Value::as_str).and_then(jwt_account_id)
        .or_else(|| prev.and_then(|p| p.account_id.clone()));
    Ok(Stored { access, refresh, expires_at: now + secs * 1000, account_id })
}

pub fn needs_refresh(expires_at: i64, now: i64) -> bool {
    expires_at - now < 5 * 60_000
}

pub fn key_for(provider: &str, account: &str) -> String {
    format!("oauth:{provider}:{account}")
}

// ---- storage + network ------------------------------------------------------

fn load(provider: &str, account: &str) -> Option<Stored> {
    serde_json::from_str(&crate::secrets::get(&key_for(provider, account))?).ok()
}
fn save(provider: &str, account: &str, s: &Stored) -> Result<(), String> {
    crate::secrets::put(&key_for(provider, account), &serde_json::to_string(s).map_err(|e| e.to_string())?)
}

async fn post(url: &str, body: Body, fields: &[(&str, &str)]) -> Result<String, String> {
    let client = tauri_plugin_http::reqwest::Client::new();
    let rb = client.post(url).header("accept", "application/json");
    let rb = match body {
        Body::Form => rb.form(fields),
        Body::Json => {
            let map: serde_json::Map<String, Value> = fields.iter().map(|(k, v)| (k.to_string(), Value::String(v.to_string()))).collect();
            rb.header("content-type", "application/json").body(Value::Object(map).to_string())
        }
    };
    let resp = rb.send().await.map_err(|e| e.without_url().to_string())?;
    let status = resp.status();
    let text = resp.text().await.map_err(|e| e.to_string())?;
    if !status.is_success() {
        return Err(format!("token endpoint returned {}", status.as_u16()));
    }
    Ok(text)
}

/// Sync resolution (detection): a stored, unexpired token or nothing.
pub fn resolve(provider: &str, account: &str, now: i64) -> Result<ResolvedAuth, FetchError> {
    let s = load(provider, account).ok_or(FetchError::NoCredentials)?;
    if s.expires_at <= now {
        return Err(FetchError::Expired);
    }
    Ok(ResolvedAuth { token: Some(s.access), account_id: s.account_id, account_hint: None })
}

/// Async resolution used for requests: refreshes the app session when it is about to expire.
pub async fn token(provider: &str, account: &str, now: i64) -> Result<ResolvedAuth, FetchError> {
    let mut s = load(provider, account).ok_or(FetchError::NoCredentials)?;
    if needs_refresh(s.expires_at, now) {
        let c = config(provider).map_err(|_| FetchError::NoCredentials)?;
        let body = post(c.token_url, Body::Json, &[("grant_type", "refresh_token"), ("refresh_token", &s.refresh), ("client_id", c.client_id)])
            .await
            .map_err(|_| FetchError::Expired)?;
        s = parse_token(&body, now, Some(&s)).map_err(|_| FetchError::Expired)?;
        save(provider, account, &s).map_err(|_| FetchError::Malformed)?;
    }
    Ok(ResolvedAuth { token: Some(s.access), account_id: s.account_id, account_hint: None })
}

struct Pending {
    provider: String,
    pkce: Pkce,
}
static FLOWS: Mutex<Option<HashMap<String, Pending>>> = Mutex::new(None);

#[derive(serde::Serialize)]
pub struct OauthBegin {
    pub authorize_url: String,
    pub flow_id: String,
}

#[tauri::command]
pub fn oauth_begin(provider: String) -> Result<OauthBegin, String> {
    let c = config(&provider)?;
    let pkce = new_pkce();
    let url = authorize_url(c, &pkce);
    let flow_id = b64url(&rand::random::<[u8; 12]>());
    FLOWS.lock().map_err(|e| e.to_string())?.get_or_insert_with(HashMap::new).insert(flow_id.clone(), Pending { provider, pkce });
    Ok(OauthBegin { authorize_url: url, flow_id })
}

#[tauri::command]
pub async fn oauth_complete(flow_id: String, pasted: String, account: String) -> Result<(), String> {
    let pending = FLOWS.lock().map_err(|e| e.to_string())?.as_mut().and_then(|m| m.remove(&flow_id)).ok_or("login expired, start again")?;
    let c = config(&pending.provider)?;
    let code = read_pasted(&pasted, &pending.pkce.state)?;
    let mut fields = vec![
        ("grant_type", "authorization_code"),
        ("code", code.as_str()),
        ("client_id", c.client_id),
        ("redirect_uri", c.redirect_uri),
        ("code_verifier", pending.pkce.verifier.as_str()),
    ];
    if c.send_state_on_exchange {
        fields.push(("state", pending.pkce.state.as_str()));
    }
    let body = match c.exchange_body {
        Body::Json => post(c.token_url, Body::Json, &fields).await?,
        Body::Form => post(c.token_url, Body::Form, &fields).await?,
    };
    let stored = parse_token(&body, crate::auth::now_ms(), None)?;
    if pending.provider == "codex" && stored.account_id.is_none() {
        return Err("signed in, but no ChatGPT account id was returned".into());
    }
    save(&pending.provider, &account, &stored)
}

#[tauri::command]
pub fn oauth_signout(provider: String, account: String) -> Result<(), String> {
    crate::secrets::secret_delete(key_for(&provider, &account))
}

#[tauri::command]
pub fn oauth_has(provider: String, account: String) -> bool {
    load(&provider, &account).is_some()
}
