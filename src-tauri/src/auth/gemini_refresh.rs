//! In-memory refresh of Gemini CLI's access token. The refreshed token is
//! never written back to ~/.gemini/oauth_creds.json (see docs/notes/gemini-403.md).
use super::FetchError;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, OnceLock};

const TOKEN_URL: &str = "https://oauth2.googleapis.com/token";

/// Gemini CLI refreshes with its own installed-app OAuth client. QuotaDeck does not ship that
/// client's values: it reads them from the Gemini CLI installed on this computer (the same
/// machine whose ~/.gemini login we are reading), or from QUOTADECK_GEMINI_CLIENT_ID/_SECRET.
pub fn extract_client(js: &str) -> Option<(String, String)> {
    // the first `NAME = "value"` among all mentions (bundles also use the name before declaring it)
    fn value(js: &str, name: &str) -> Option<String> {
        js.match_indices(name).find_map(|(i, _)| {
            let rest = js[i + name.len()..].trim_start().strip_prefix('=')?.trim_start();
            let q = rest.chars().next().filter(|c| *c == '"' || *c == '\'')?;
            let body = &rest[1..];
            Some(body[..body.find(q)?].to_string())
        })
    }
    Some((value(js, "OAUTH_CLIENT_ID")?, value(js, "OAUTH_CLIENT_SECRET")?))
}

/// Search a gemini-cli install directory (bundle chunks or gemini-cli-core dist) for the client.
pub fn find_client_in(root: &Path) -> Option<(String, String)> {
    let mut stack = vec![(root.to_path_buf(), 0u8)];
    let mut seen = 0;
    while let Some((dir, depth)) = stack.pop() {
        let Ok(entries) = std::fs::read_dir(&dir) else { continue };
        for e in entries.flatten() {
            let p = e.path();
            let name = e.file_name().to_string_lossy().to_string();
            if p.is_dir() {
                if depth < 8 && (name == "bundle" || name == "dist" || name == "src" || name == "code_assist"
                    || name == "node_modules" || name.starts_with('@') || name.starts_with("gemini-cli")) {
                    stack.push((p, depth + 1));
                }
            } else if name.ends_with(".js") {
                seen += 1;
                if seen > 5000 {
                    return None;
                }
                if e.metadata().map(|m| m.len() > 20_000_000).unwrap_or(true) {
                    continue;
                }
                if let Ok(text) = std::fs::read_to_string(&p) {
                    if text.contains("OAUTH_CLIENT_SECRET") {
                        if let Some(c) = extract_client(&text) {
                            return Some(c);
                        }
                    }
                }
            }
        }
    }
    None
}

fn install_dirs() -> Vec<PathBuf> {
    let home = super::cli_files::home_dir();
    let mut v = Vec::new();
    if let Some(a) = std::env::var_os("APPDATA") {
        v.push(PathBuf::from(a).join("npm/node_modules/@google/gemini-cli"));
    }
    if let Some(p) = std::env::var_os("NPM_CONFIG_PREFIX") {
        v.push(PathBuf::from(&p).join("lib/node_modules/@google/gemini-cli"));
        v.push(PathBuf::from(p).join("node_modules/@google/gemini-cli"));
    }
    for p in ["/usr/local/lib/node_modules", "/opt/homebrew/lib/node_modules", "/usr/lib/node_modules"] {
        v.push(PathBuf::from(p).join("@google/gemini-cli"));
    }
    v.push(home.join(".npm-global/lib/node_modules/@google/gemini-cli"));
    v.push(home.join(".bun/install/global/node_modules/@google/gemini-cli"));
    v
}

fn client() -> Option<(String, String)> {
    static C: OnceLock<Option<(String, String)>> = OnceLock::new();
    C.get_or_init(|| {
        if let (Ok(id), Ok(secret)) = (std::env::var("QUOTADECK_GEMINI_CLIENT_ID"), std::env::var("QUOTADECK_GEMINI_CLIENT_SECRET")) {
            return Some((id, secret));
        }
        install_dirs().iter().find_map(|d| find_client_in(d))
    })
    .clone()
}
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
    // Without the installed CLI's client we can't refresh: report the login as expired.
    let (client_id, client_secret) = client().ok_or(FetchError::Expired)?;
    let http = tauri_plugin_http::reqwest::Client::new();
    let resp = http
        .post(TOKEN_URL)
        .form(&[("client_id", client_id.as_str()), ("client_secret", client_secret.as_str()), ("refresh_token", refresh), ("grant_type", "refresh_token")])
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
