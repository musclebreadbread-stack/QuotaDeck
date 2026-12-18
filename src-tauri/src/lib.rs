mod auth;
mod fetch;
mod idle;
mod logscan;
mod oauth;
#[cfg(test)]
mod oauth_tests;
mod secrets;
mod tray;

use tauri::WindowEvent;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // single-instance must be registered first
        .plugin(tauri_plugin_single_instance::init(|app, _argv, _cwd| {
            tray::show_main(app);
        }))
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .plugin(tauri_plugin_store::Builder::default().build())
        .plugin(tauri_plugin_sql::Builder::default().build())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec!["--minimized"]),
        ))
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            tray::build(app.handle())?;
            Ok(())
        })
        .on_window_event(|window, event| {
            // Closing the window hides it to the tray instead of quitting.
            if let WindowEvent::CloseRequested { api, .. } = event {
                if window.label() == "main" {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            fetch::auth_fetch,
            fetch::detect_sources,
            secrets::secret_set,
            secrets::secret_delete,
            secrets::secret_has,
            idle::idle_seconds,
            logscan::scan_logs,
            tray::set_tray_tooltip,
            oauth::oauth_begin,
            oauth::oauth_complete,
            oauth::oauth_signout,
            oauth::oauth_has,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
