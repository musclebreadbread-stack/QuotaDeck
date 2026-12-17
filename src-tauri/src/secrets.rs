//! User-entered API keys and app OAuth tokens live only in the OS keyring.
//! Values are never returned to the webview: there is no `secret_get` command.

const SERVICE: &str = "QuotaDeck";

fn entry(key: &str) -> Result<keyring::Entry, String> {
    keyring::Entry::new(SERVICE, key).map_err(|e| e.to_string())
}

/// Rust-internal read, used by auth resolution only.
pub fn get(key: &str) -> Option<String> {
    entry(key).ok()?.get_password().ok()
}

pub fn put(key: &str, value: &str) -> Result<(), String> {
    entry(key)?.set_password(value).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn secret_set(key: String, value: String) -> Result<(), String> {
    if value.trim().is_empty() {
        return Err("empty".into());
    }
    put(&key, value.trim())
}

#[tauri::command]
pub fn secret_delete(key: String) -> Result<(), String> {
    match entry(&key)?.delete_credential() {
        Ok(()) => Ok(()),
        Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
pub fn secret_has(key: String) -> bool {
    get(&key).is_some()
}
