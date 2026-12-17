//! Each credential source may only be sent to its own service's hosts.
use super::{AuthSource, FetchError};

fn hosts_for_service(name: &str) -> &'static [&'static str] {
    match name {
        "openrouter" => &["openrouter.ai"],
        "deepseek" => &["api.deepseek.com"],
        "ollama" => &["ollama.com"],
        "opencode" | "opencode-go" => &["opencode.ai"],
        "claude" => &["api.anthropic.com", "claude.ai", "console.anthropic.com"],
        "codex" => &["chatgpt.com", "auth.openai.com"],
        _ => &[],
    }
}

pub fn allowed_hosts(source: &AuthSource) -> &'static [&'static str] {
    match source {
        AuthSource::ClaudeCli { .. } => &["api.anthropic.com", "claude.ai"],
        AuthSource::CodexCli => &["chatgpt.com"],
        AuthSource::GeminiCli => &["cloudcode-pa.googleapis.com", "oauth2.googleapis.com"],
        AuthSource::OpencodeCli { entry } => hosts_for_service(entry),
        AuthSource::Keyring { key } => hosts_for_service(key.split(':').next().unwrap_or("")),
        AuthSource::AppOauth { provider, .. } => hosts_for_service(provider),
        AuthSource::None => &[],
    }
}

/// Reject anything that is not https to an exact allowed host.
pub fn check_url(source: &AuthSource, url: &str) -> Result<(), FetchError> {
    let parsed = url::Url::parse(url).map_err(|_| FetchError::HostNotAllowed)?;
    if parsed.scheme() != "https" {
        return Err(FetchError::HostNotAllowed);
    }
    let host = parsed.host_str().ok_or(FetchError::HostNotAllowed)?;
    if matches!(source, AuthSource::None) {
        return Ok(());
    }
    if allowed_hosts(source).iter().any(|h| *h == host) {
        Ok(())
    } else {
        Err(FetchError::HostNotAllowed)
    }
}
