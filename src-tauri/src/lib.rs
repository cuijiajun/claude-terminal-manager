mod config;
mod session_history;
mod terminal;
mod usage;

use std::{
    path::{Path, PathBuf},
    process::Command,
};

use config::{add_project_to_config, remove_project_from_config, AppConfig, ConfigPatch, ConfigStore, ProjectInput};
use session_history::{merge_session_records, SessionHistoryStore};
use tauri::{AppHandle, Manager, State};
use terminal::{SessionInput, TerminalManager, TerminalSession};
use usage::UsageSummary;

struct AppState {
    config: ConfigStore,
    session_history: SessionHistoryStore,
    terminals: TerminalManager,
}

impl AppState {
    fn new(config_dir: PathBuf) -> Self {
        let config = ConfigStore::new(config_dir.join("config.json"));
        let shell = config.load().default_shell;
        Self {
            config,
            session_history: SessionHistoryStore::new(config_dir.join("session-history.json")),
            terminals: TerminalManager::new(shell),
        }
    }
}

#[tauri::command]
fn get_config(state: State<'_, AppState>) -> Result<AppConfig, String> {
    Ok(state.config.load())
}

#[tauri::command]
fn update_config(state: State<'_, AppState>, patch: ConfigPatch) -> Result<AppConfig, String> {
    state.config.update(patch)
}

#[tauri::command]
fn add_project(state: State<'_, AppState>, input: ProjectInput) -> Result<AppConfig, String> {
    let config = state.config.load();
    let next = add_project_to_config(config, input)?;
    state.config.save(&next)?;
    Ok(next)
}

#[tauri::command]
fn remove_project(state: State<'_, AppState>, project_id: String) -> Result<AppConfig, String> {
    let config = state.config.load();
    let next = remove_project_from_config(config, &project_id);
    state.config.save(&next)?;
    Ok(next)
}

#[tauri::command]
fn list_sessions(state: State<'_, AppState>) -> Result<Vec<TerminalSession>, String> {
    let sessions = merge_session_records(state.session_history.load(), state.terminals.list_sessions());
    state.session_history.save_all(&sessions)?;
    Ok(sessions)
}

#[tauri::command]
fn create_session(
    app: AppHandle,
    state: State<'_, AppState>,
    input: SessionInput,
) -> Result<TerminalSession, String> {
    let config = state.config.load();
    let session = state.terminals.create_session(app, input, &config.default_command)?;
    state.session_history.upsert(&session)?;
    Ok(session)
}

#[tauri::command]
fn restart_session(
    app: AppHandle,
    state: State<'_, AppState>,
    session_id: String,
) -> Result<TerminalSession, String> {
    let Some(record) = state.session_history.get(&session_id) else {
        return Err("Session record not found".to_string());
    };
    let config = state.config.load();
    let input = SessionInput {
        title: Some(record.title),
        cwd: record.cwd,
        command: Some(record.command),
    };
    let session = state
        .terminals
        .create_session_with_id(app, input, &config.default_command, Some(session_id))?;
    state.session_history.upsert(&session)?;
    Ok(session)
}

#[tauri::command]
fn write_terminal(state: State<'_, AppState>, session_id: String, data: String) -> Result<(), String> {
    state.terminals.write(&session_id, &data)
}

#[tauri::command]
fn resize_terminal(state: State<'_, AppState>, session_id: String, cols: u16, rows: u16) -> Result<(), String> {
    state.terminals.resize(&session_id, cols, rows)
}

#[tauri::command]
fn close_session(state: State<'_, AppState>, session_id: String) -> Result<bool, String> {
    let closed = state.terminals.close(&session_id)?;
    let removed = state.session_history.remove(&session_id)?;
    Ok(closed || removed.is_some())
}

#[tauri::command]
fn rename_session(
    state: State<'_, AppState>,
    session_id: String,
    title: String,
) -> Result<Option<TerminalSession>, String> {
    let active = state.terminals.rename(&session_id, &title)?;
    let saved = state.session_history.rename(&session_id, &title)?;
    Ok(active.or(saved))
}

#[tauri::command]
fn mark_session_exited(state: State<'_, AppState>, session_id: String) -> Result<Option<TerminalSession>, String> {
    state.session_history.mark_status(&session_id, "exited")
}

#[tauri::command]
fn open_directory(path: String) -> Result<(), String> {
    let path = PathBuf::from(path.trim());
    if !path.is_dir() {
        return Err("Directory does not exist".to_string());
    }

    let (program, args) = file_browser_command(path.as_path());
    Command::new(program)
        .args(args)
        .spawn()
        .map_err(|error| error.to_string())?;
    Ok(())
}

#[tauri::command]
async fn refresh_usage(state: State<'_, AppState>) -> Result<UsageSummary, String> {
    let config = state.config.load();
    tauri::async_runtime::spawn_blocking(move || usage::refresh_usage(&config))
        .await
        .map_err(|error| error.to_string())?
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            if let Some(icon) = app.default_window_icon().cloned() {
                if let Some(window) = app.get_webview_window("main") {
                    window.set_icon(icon)?;
                }
            }

            let config_dir = app
                .path()
                .app_config_dir()
                .map_err(|error| format!("failed to resolve config dir: {error}"))?;
            std::fs::create_dir_all(&config_dir)
                .map_err(|error| format!("failed to create config dir: {error}"))?;
            app.manage(AppState::new(config_dir));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_config,
            update_config,
            add_project,
            remove_project,
            list_sessions,
            create_session,
            restart_session,
            write_terminal,
            resize_terminal,
            close_session,
            rename_session,
            mark_session_exited,
            open_directory,
            refresh_usage
        ])
        .run(tauri::generate_context!())
        .expect("error while running Claude Terminal Manager");
}

fn file_browser_command(path: &Path) -> (&'static str, Vec<String>) {
    if cfg!(target_os = "windows") {
        ("explorer", vec![path.to_string_lossy().to_string()])
    } else if cfg!(target_os = "macos") {
        ("open", vec![path.to_string_lossy().to_string()])
    } else {
        ("xdg-open", vec![path.to_string_lossy().to_string()])
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn file_browser_command_uses_platform_launcher() {
        let path = PathBuf::from("E:\\app");
        let (program, args) = file_browser_command(path.as_path());

        if cfg!(target_os = "windows") {
            assert_eq!(program, "explorer");
        } else if cfg!(target_os = "macos") {
            assert_eq!(program, "open");
        } else {
            assert_eq!(program, "xdg-open");
        }
        assert_eq!(args.len(), 1);
    }
}
