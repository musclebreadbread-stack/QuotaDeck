//! App-owned OAuth sessions (Task 13). Until a session exists, resolution fails
//! with NoCredentials so the "auto" mode falls back to the CLI source.
use crate::auth::{FetchError, ResolvedAuth};

pub fn resolve(provider: &str, account: &str, now: i64) -> Result<ResolvedAuth, FetchError> {
    let _ = (provider, account, now);
    Err(FetchError::NoCredentials)
}
