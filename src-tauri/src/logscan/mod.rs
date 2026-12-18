//! Incremental, append-only scanning of CLI session logs for token usage.
//! Only counts, model names, ids and timestamps are extracted; message text is dropped.
#[cfg(test)]
mod tests;

use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;
use std::io::{BufRead, BufReader, Seek, SeekFrom};
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Kind {
    Claude,
    Codex,
    Gemini,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct UsageEvent {
    pub msg_id: String,
    pub tool: String,
    pub model: String,
    pub ts: String,
    pub input: u64,
    pub output: u64,
    pub cache_read: u64,
    pub cache_write: u64,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
pub struct FileState {
    pub offset: u64,
    pub size: u64,
    pub model: Option<String>,
}

fn u(v: &Value, ptr: &str) -> u64 {
    v.pointer(ptr).and_then(Value::as_u64).unwrap_or(0)
}
fn s(v: &Value, ptr: &str) -> Option<String> {
    v.pointer(ptr).and_then(Value::as_str).map(str::to_string)
}

fn claude_event(v: &Value) -> Option<UsageEvent> {
    if v.get("type")?.as_str()? != "assistant" {
        return None;
    }
    let id = s(v, "/message/id")?;
    v.pointer("/message/usage")?;
    Some(UsageEvent {
        msg_id: format!("claude:{id}"),
        tool: "claude".into(),
        model: s(v, "/message/model").unwrap_or_else(|| "unknown".into()),
        ts: s(v, "/timestamp")?,
        input: u(v, "/message/usage/input_tokens"),
        output: u(v, "/message/usage/output_tokens"),
        cache_read: u(v, "/message/usage/cache_read_input_tokens"),
        cache_write: u(v, "/message/usage/cache_creation_input_tokens"),
    })
}

fn codex_event(v: &Value, model: &mut Option<String>, file_key: &str, line_offset: u64) -> Option<UsageEvent> {
    match v.get("type")?.as_str()? {
        "turn_context" => {
            if let Some(m) = s(v, "/payload/model") {
                *model = Some(m);
            }
            None
        }
        "event_msg" if s(v, "/payload/type").as_deref() == Some("token_count") => {
            let last = v.pointer("/payload/info/last_token_usage")?;
            let input = u(last, "/input_tokens");
            let cached = u(last, "/cached_input_tokens");
            Some(UsageEvent {
                msg_id: format!("codex:{file_key}:{line_offset}"),
                tool: "codex".into(),
                model: model.clone().unwrap_or_else(|| "unknown".into()),
                ts: s(v, "/timestamp")?,
                input: input.saturating_sub(cached),
                output: u(last, "/output_tokens"),
                cache_read: cached,
                cache_write: u(last, "/cache_write_input_tokens"),
            })
        }
        _ => None,
    }
}

fn gemini_events(json: &str) -> Vec<UsageEvent> {
    let Ok(v) = serde_json::from_str::<Value>(json) else { return vec![] };
    let Some(msgs) = v.get("messages").and_then(Value::as_array) else { return vec![] };
    msgs.iter()
        .filter(|m| m.get("type").and_then(Value::as_str) == Some("gemini") && m.get("tokens").is_some())
        .filter_map(|m| {
            let cached = u(m, "/tokens/cached");
            Some(UsageEvent {
                msg_id: format!("gemini:{}", s(m, "/id")?),
                tool: "gemini".into(),
                model: s(m, "/model").unwrap_or_else(|| "unknown".into()),
                ts: s(m, "/timestamp")?,
                input: u(m, "/tokens/input").saturating_sub(cached),
                output: u(m, "/tokens/output") + u(m, "/tokens/thoughts"),
                cache_read: cached,
                cache_write: 0,
            })
        })
        .collect()
}

/// Keep the last event per msg_id, preserving first-seen order.
fn dedupe(events: Vec<UsageEvent>) -> Vec<UsageEvent> {
    let mut idx: HashMap<String, usize> = HashMap::new();
    let mut out: Vec<UsageEvent> = Vec::new();
    for e in events {
        match idx.get(&e.msg_id) {
            Some(&i) => out[i] = e,
            None => {
                idx.insert(e.msg_id.clone(), out.len());
                out.push(e);
            }
        }
    }
    out
}

pub fn scan_file(path: &Path, prev: Option<&FileState>, kind: Kind, max_events: usize) -> std::io::Result<(Vec<UsageEvent>, FileState)> {
    let size = std::fs::metadata(path)?.len();
    let mut state = match prev {
        Some(p) if p.size <= size && p.offset <= size => p.clone(),
        _ => FileState::default(), // new or truncated/rewritten file
    };
    if kind == Kind::Gemini {
        // Whole-file JSON: re-read when it changed; msg ids dedupe in the database.
        if prev.is_some() && state.size == size && state.offset == size {
            return Ok((vec![], state));
        }
        let events = gemini_events(&std::fs::read_to_string(path)?);
        return Ok((events, FileState { offset: size, size, model: None }));
    }
    let file_key = path.file_stem().and_then(|s| s.to_str()).unwrap_or("f").to_string();
    let mut reader = BufReader::new(std::fs::File::open(path)?);
    reader.seek(SeekFrom::Start(state.offset))?;
    let mut events = Vec::new();
    let mut buf = Vec::new();
    let mut pos = state.offset;
    loop {
        if events.len() >= max_events {
            break;
        }
        buf.clear();
        let n = reader.read_until(b'\n', &mut buf)?;
        if n == 0 || buf.last() != Some(&b'\n') {
            break; // EOF or a line still being written
        }
        let line_offset = pos;
        pos += n as u64;
        // cheap pre-filter before JSON parsing (logs can be gigabytes)
        let interesting = match kind {
            Kind::Claude => memchr_contains(&buf, b"\"usage\""),
            Kind::Codex => memchr_contains(&buf, b"token_count") || memchr_contains(&buf, b"turn_context"),
            Kind::Gemini => false,
        };
        if !interesting {
            continue;
        }
        let Ok(v) = serde_json::from_slice::<Value>(&buf) else { continue };
        let ev = match kind {
            Kind::Claude => claude_event(&v),
            Kind::Codex => codex_event(&v, &mut state.model, &file_key, line_offset),
            Kind::Gemini => None,
        };
        if let Some(e) = ev {
            events.push(e);
        }
    }
    state.offset = pos;
    state.size = size;
    Ok((dedupe(events), state))
}

fn memchr_contains(hay: &[u8], needle: &[u8]) -> bool {
    hay.windows(needle.len()).any(|w| w == needle)
}

// ---- command ---------------------------------------------------------------

#[derive(Debug, Default, Deserialize)]
pub struct LogRoots {
    pub claude: Option<String>,
    pub codex: Option<String>,
    pub gemini: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct ScanResult {
    pub events: Vec<UsageEvent>,
    pub offsets: HashMap<String, FileState>,
    /// true when max_events cut the scan short; call again to continue
    pub more: bool,
}

fn walk(dir: &Path, ext: &str, out: &mut Vec<PathBuf>, depth: usize) {
    if depth > 6 {
        return;
    }
    let Ok(rd) = std::fs::read_dir(dir) else { return };
    for e in rd.flatten() {
        let p = e.path();
        if p.is_dir() {
            walk(&p, ext, out, depth + 1);
        } else if p.extension().and_then(|x| x.to_str()) == Some(ext) {
            out.push(p);
        }
    }
}

const MAX_AGE: std::time::Duration = std::time::Duration::from_secs(90 * 86_400);

pub fn scan_all(offsets: HashMap<String, FileState>, roots: LogRoots, max_events: usize) -> ScanResult {
    let home = crate::auth::cli_files::home_dir();
    let sources: [(Kind, PathBuf, &str); 3] = [
        (Kind::Claude, roots.claude.map(PathBuf::from).unwrap_or_else(|| home.join(".claude").join("projects")), "jsonl"),
        (Kind::Codex, roots.codex.map(PathBuf::from).unwrap_or_else(|| home.join(".codex").join("sessions")), "jsonl"),
        (Kind::Gemini, roots.gemini.map(PathBuf::from).unwrap_or_else(|| home.join(".gemini").join("tmp")), "json"),
    ];
    let mut out = ScanResult { events: vec![], offsets: HashMap::new(), more: false };
    for (kind, root, ext) in sources {
        let mut files = vec![];
        walk(&root, ext, &mut files, 0);
        for f in files {
            if kind == Kind::Gemini && !f.to_string_lossy().contains("chats") {
                continue;
            }
            let key = f.to_string_lossy().to_string();
            let prev = offsets.get(&key);
            if prev.is_none() {
                let old = std::fs::metadata(&f).and_then(|m| m.modified()).map(|t| t.elapsed().unwrap_or_default() > MAX_AGE).unwrap_or(false);
                if old {
                    continue;
                }
            }
            let budget = max_events.saturating_sub(out.events.len());
            if budget == 0 {
                out.more = true;
                return out;
            }
            if let Ok((ev, st)) = scan_file(&f, prev, kind, budget) {
                if ev.len() >= budget {
                    out.more = true;
                }
                out.events.extend(ev);
                out.offsets.insert(key, st);
            }
        }
    }
    out
}

#[tauri::command]
pub async fn scan_logs(offsets: HashMap<String, FileState>, roots: Option<LogRoots>, max_events: Option<usize>) -> Result<ScanResult, String> {
    let roots = roots.unwrap_or_default();
    tauri::async_runtime::spawn_blocking(move || scan_all(offsets, roots, max_events.unwrap_or(20_000)))
        .await
        .map_err(|e| e.to_string())
}
