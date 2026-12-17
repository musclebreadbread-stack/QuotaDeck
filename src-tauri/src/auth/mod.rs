pub mod allowlist;
pub mod cli_files;
pub mod gemini_refresh;
#[cfg(test)]
mod tests;

use serde::{Deserialize, Serialize};

/// Where the credential for a request comes from. Tokens never leave Rust.
#[derive(Debug, Clone, Deserialize, Serialize, PartialEq)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum AuthSource {
    ClaudeCli { config_dir: Option<String> },
    CodexCli,
    GeminiCli,
    /// An entry of OpenCode's auth.json, e.g. "openrouter" or "opencode-go".
    OpencodeCli { entry: String },
    /// A user-entered secret in the OS keyring. Prefix decides the allowed host.
    Keyring { key: String },
    AppOauth { provider: String, account: String },
    None,
}

#[derive(Debug, Clone, Default, PartialEq)]
pub struct ResolvedAuth {
    pub token: Option<String>,
    pub account_id: Option<String>,
    /// Non-secret hint such as plan name. Safe to return to the webview.
    pub account_hint: Option<String>,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(tag = "kind", content = "detail")]
pub enum FetchError {
    NoCredentials,
    Expired,
    HostNotAllowed,
    Network(String),
    Malformed,
}

pub fn now_ms() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

/// Replace `{{token}}` and `{{account_id}}` placeholders in header values.
pub fn resolve_headers(
    headers: &[(String, String)],
    auth: &ResolvedAuth,
) -> Result<Vec<(String, String)>, FetchError> {
    headers
        .iter()
        .map(|(k, v)| {
            let mut out = v.clone();
            for (ph, val) in [("{{token}}", &auth.token), ("{{account_id}}", &auth.account_id)] {
                if out.contains(ph) {
                    let val = val.as_deref().ok_or(FetchError::NoCredentials)?;
                    out = out.replace(ph, val);
                }
            }
            Ok((k.clone(), out))
        })
        .collect()
}

/// Resolve the credential for a source.
pub fn resolve(source: &AuthSource, now: i64) -> Result<ResolvedAuth, FetchError> {
    use cli_files::*;
    match source {
        AuthSource::ClaudeCli { config_dir } => parse_claude(&read_file(&claude_path(config_dir.as_deref()))?, now),
        AuthSource::CodexCli => parse_codex(&read_file(&codex_path())?),
        AuthSource::GeminiCli => parse_gemini(&read_file(&gemini_path())?, now),
        AuthSource::OpencodeCli { entry } => parse_opencode(&read_file(&opencode_path())?, entry, now),
        AuthSource::Keyring { key } => crate::secrets::get(key)
            .map(|t| ResolvedAuth { token: Some(t), ..Default::default() })
            .ok_or(FetchError::NoCredentials),
        AuthSource::AppOauth { provider, account } => crate::oauth::resolve(provider, account, now),
        AuthSource::None => Ok(ResolvedAuth::default()),
    }
}
