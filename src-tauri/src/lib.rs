mod config;
mod terminal;
mod usage;

use std::path::PathBuf;

use config::{add_project_to_config, remove_project_from_config, AppConfig, ConfigPatch, ConfigStore, ProjectInput};
use tauri::{AppHandle, Manager, State};
use terminal::{SessionInput, TerminalManager, TerminalSession};
use usage::UsageSummary;

struct AppState {
    config: ConfigStore,
    terminals: TerminalManager,
}

impl AppState {
    fn new(config_path: PathBuf) -> Self {
        let config = ConfigStore::new(config_path);
        let shell = config.load().default_shell;
        Self {
            config,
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
    Ok(state.terminals.list_sessions())
}

#[tauri::command]
fn create_session(
    app: AppHandle,
    state: State<'_, AppState>,
    input: SessionInput,
) -> Result<TerminalSession, String> {
    let config = state.config.load();
    state.terminals.create_session(app, input, &config.default_command)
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
    state.terminals.close(&session_id)
}

#[tauri::command]
fn rename_session(
    state: State<'_, AppState>,
    session_id: String,
    title: String,
) -> Result<Option<TerminalSession>, String> {
    state.terminals.rename(&session_id, &title)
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
            let config_dir = app
                .path()
                .app_config_dir()
                .map_err(|error| format!("failed to resolve config dir: {error}"))?;
            std::fs::create_dir_all(&config_dir)
                .map_err(|error| format!("failed to create config dir: {error}"))?;
            app.manage(AppState::new(config_dir.join("config.json")));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_config,
            update_config,
            add_project,
            remove_project,
            list_sessions,
            create_session,
            write_terminal,
            resize_terminal,
            close_session,
            rename_session,
            refresh_usage
        ])
        .run(tauri::generate_context!())
        .expect("error while running Claude Terminal Manager");
}
