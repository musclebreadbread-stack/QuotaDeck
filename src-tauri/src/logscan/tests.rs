use super::{scan_file, FileState, Kind};
use std::io::Write;
use std::path::PathBuf;

fn tmp(name: &str, content: &str) -> PathBuf {
    let dir = std::env::temp_dir().join("quotadeck-logscan-tests");
    std::fs::create_dir_all(&dir).unwrap();
    let p = dir.join(name);
    std::fs::write(&p, content).unwrap();
    p
}

fn claude_line(id: &str, out: u64) -> String {
    format!(
        r#"{{"type":"assistant","timestamp":"2026-12-17T10:00:00Z","message":{{"id":"{id}","model":"claude-sonnet-5-5","content":[{{"type":"text","text":"SECRET PROMPT TEXT"}}],"usage":{{"input_tokens":2,"cache_creation_input_tokens":100,"cache_read_input_tokens":50,"output_tokens":{out}}}}}}}"#
    )
}

#[test]
fn incomplete_last_line_is_left_for_the_next_scan() {
    let full = format!("{}\n{}\n", claude_line("m1", 10), claude_line("m2", 20));
    let partial = &claude_line("m3", 30)[..40];
    let p = tmp("partial.jsonl", &format!("{full}{partial}"));
    let (ev, st) = scan_file(&p, None, Kind::Claude, usize::MAX).unwrap();
    assert_eq!(ev.len(), 2);
    assert_eq!(st.offset, full.len() as u64);

    // the CLI finishes writing the line
    let mut f = std::fs::OpenOptions::new().write(true).truncate(true).open(&p).unwrap();
    write!(f, "{full}{}\n", claude_line("m3", 30)).unwrap();
    drop(f);
    let (ev2, st2) = scan_file(&p, Some(&st), Kind::Claude, usize::MAX).unwrap();
    assert_eq!(ev2.len(), 1);
    assert_eq!(ev2[0].msg_id, "claude:m3");
    assert_eq!(st2.offset, std::fs::metadata(&p).unwrap().len());
}

#[test]
fn streamed_duplicates_keep_only_the_last_value() {
    let p = tmp("dupes.jsonl", &format!("{}\n{}\n", claude_line("m1", 5), claude_line("m1", 99)));
    let (ev, _) = scan_file(&p, None, Kind::Claude, usize::MAX).unwrap();
    assert_eq!(ev.len(), 1);
    assert_eq!(ev[0].output, 99);
    assert_eq!(ev[0].cache_read, 50);
    assert_eq!(ev[0].cache_write, 100);
}

#[test]
fn truncated_file_is_reread_from_the_start() {
    let p = tmp("trunc.jsonl", &format!("{}\n", claude_line("m9", 1)));
    let prev = FileState { offset: 10_000, size: 10_000, model: None };
    let (ev, st) = scan_file(&p, Some(&prev), Kind::Claude, usize::MAX).unwrap();
    assert_eq!(ev.len(), 1);
    assert!(st.offset < 10_000);
}

#[test]
fn prompt_text_never_reaches_events() {
    let p = tmp("secret.jsonl", &format!("{}\n", claude_line("m1", 1)));
    let (ev, _) = scan_file(&p, None, Kind::Claude, usize::MAX).unwrap();
    let json = serde_json::to_string(&ev).unwrap();
    assert!(!json.contains("SECRET PROMPT TEXT"));
}

#[test]
fn codex_token_counts_use_the_model_from_turn_context_and_split_cached_input() {
    let ctx = r#"{"timestamp":"2026-12-13T06:15:37Z","type":"turn_context","payload":{"model":"gpt-6.1-sol"}}"#;
    let tc = r#"{"timestamp":"2026-12-13T06:15:46Z","type":"event_msg","payload":{"type":"token_count","info":{"last_token_usage":{"input_tokens":1000,"cached_input_tokens":800,"output_tokens":50,"reasoning_output_tokens":10,"total_tokens":1050}}}}"#;
    let p = tmp("rollout-x.jsonl", &format!("{ctx}\n{tc}\n"));
    let (ev, st) = scan_file(&p, None, Kind::Codex, usize::MAX).unwrap();
    assert_eq!(ev.len(), 1);
    assert_eq!(ev[0].model, "gpt-6.1-sol");
    assert_eq!((ev[0].input, ev[0].cache_read, ev[0].output), (200, 800, 50));
    assert_eq!(st.model.as_deref(), Some("gpt-6.1-sol"));
}

#[test]
fn codex_model_survives_across_incremental_scans() {
    let ctx = r#"{"timestamp":"2026-12-13T06:15:37Z","type":"turn_context","payload":{"model":"gpt-6.1-sol"}}"#;
    let p = tmp("rollout-y.jsonl", &format!("{ctx}\n"));
    let (_, st) = scan_file(&p, None, Kind::Codex, usize::MAX).unwrap();
    let tc = r#"{"timestamp":"2026-12-13T06:16:00Z","type":"event_msg","payload":{"type":"token_count","info":{"last_token_usage":{"input_tokens":10,"cached_input_tokens":0,"output_tokens":5}}}}"#;
    std::fs::write(&p, format!("{ctx}\n{tc}\n")).unwrap();
    let (ev, _) = scan_file(&p, Some(&st), Kind::Codex, usize::MAX).unwrap();
    assert_eq!(ev[0].model, "gpt-6.1-sol");
}

#[test]
fn max_events_stops_early_at_a_line_boundary() {
    let lines: String = (0..5).map(|i| claude_line(&format!("x{i}"), 1) + "\n").collect();
    let p = tmp("many.jsonl", &lines);
    let (ev, st) = scan_file(&p, None, Kind::Claude, 2).unwrap();
    assert_eq!(ev.len(), 2);
    let (ev2, _) = scan_file(&p, Some(&st), Kind::Claude, usize::MAX).unwrap();
    assert_eq!(ev2.len(), 3);
}

#[test]
fn gemini_chat_json_yields_gemini_messages_with_tokens() {
    let chat = r#"{"sessionId":"s","messages":[{"id":"u1","type":"user","content":"SECRET"},{"id":"g1","type":"gemini","timestamp":"2026-12-17T01:00:00Z","model":"gemini-2.5-pro","tokens":{"input":100,"output":20,"cached":30,"thoughts":5,"total":155}}]}"#;
    let p = tmp("session-1.json", chat);
    let (ev, _) = scan_file(&p, None, Kind::Gemini, usize::MAX).unwrap();
    assert_eq!(ev.len(), 1);
    assert_eq!(ev[0].msg_id, "gemini:g1");
    assert_eq!((ev[0].input, ev[0].output, ev[0].cache_read), (70, 25, 30));
}
