use std::{
    collections::HashMap,
    io::{Read, Write},
    path::PathBuf,
    sync::Mutex,
    thread,
};

use portable_pty::{native_pty_system, Child, CommandBuilder, MasterPty, PtySize};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter};
use uuid::Uuid;

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TerminalSession {
    pub id: String,
    pub title: String,
    pub cwd: String,
    pub command: String,
    pub status: String,
    pub created_at: String,
    pub last_activity_at: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionInput {
    pub title: Option<String>,
    pub cwd: String,
    pub command: Option<String>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct TerminalDataEvent {
    session_id: String,
    data: String,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct SessionExitEvent {
    session_id: String,
}

struct TerminalEntry {
    session: Mutex<TerminalSession>,
    master: Box<dyn MasterPty + Send>,
    writer: Mutex<Box<dyn Write + Send>>,
    child: Mutex<Box<dyn Child + Send>>,
}

pub struct TerminalManager {
    shell: String,
    sessions: Mutex<HashMap<String, TerminalEntry>>,
}

impl TerminalManager {
    pub fn new(shell: String) -> Self {
        Self {
            shell,
            sessions: Mutex::new(HashMap::new()),
        }
    }

    pub fn list_sessions(&self) -> Vec<TerminalSession> {
        self.sessions
            .lock()
            .expect("terminal sessions lock poisoned")
            .values()
            .map(|entry| entry.session.lock().expect("terminal session lock poisoned").clone())
            .collect()
    }

    pub fn create_session(
        &self,
        app: AppHandle,
        input: SessionInput,
        default_command: &str,
    ) -> Result<TerminalSession, String> {
        self.create_session_with_id(app, input, default_command, None)
    }

    pub fn create_session_with_id(
        &self,
        app: AppHandle,
        input: SessionInput,
        default_command: &str,
        session_id: Option<String>,
    ) -> Result<TerminalSession, String> {
        let cwd = PathBuf::from(input.cwd.trim());
        if !cwd.exists() {
            return Err("Project directory does not exist".to_string());
        }

        let id = session_id.unwrap_or_else(|| format!("session-{}", Uuid::new_v4()));
        let command = input
            .command
            .as_deref()
            .map(str::trim)
            .filter(|value| !value.is_empty())
            .unwrap_or(default_command)
            .to_string();
        let title = input
            .title
            .as_deref()
            .map(str::trim)
            .filter(|value| !value.is_empty())
            .map(str::to_string)
            .unwrap_or_else(|| cwd.file_name().and_then(|name| name.to_str()).unwrap_or(input.cwd.as_str()).to_string());
        let now = chrono::Local::now().to_rfc3339();

        let pty_system = native_pty_system();
        let pair = pty_system
            .openpty(PtySize {
                rows: 30,
                cols: 100,
                pixel_width: 0,
                pixel_height: 0,
            })
            .map_err(|error| error.to_string())?;

        let mut builder = CommandBuilder::new(&self.shell);
        builder.cwd(cwd);
        let child = pair
            .slave
            .spawn_command(builder)
            .map_err(|error| error.to_string())?;
        let mut reader = pair.master.try_clone_reader().map_err(|error| error.to_string())?;
        let writer = pair.master.take_writer().map_err(|error| error.to_string())?;

        let session = TerminalSession {
            id: id.clone(),
            title,
            cwd: input.cwd.trim().to_string(),
            command: command.clone(),
            status: "running".to_string(),
            created_at: now.clone(),
            last_activity_at: now,
        };

        if let Some(entry) = self.sessions.lock().expect("terminal sessions lock poisoned").remove(&id) {
            let _ = entry.child.lock().expect("terminal child lock poisoned").kill();
        }

        self.sessions.lock().expect("terminal sessions lock poisoned").insert(
            id.clone(),
            TerminalEntry {
                session: Mutex::new(session.clone()),
                master: pair.master,
                writer: Mutex::new(writer),
                child: Mutex::new(child),
            },
        );

        if !command.is_empty() {
            self.write(&id, &format!("{}{}", command, line_ending()))?;
        }

        let session_id = id.clone();
        thread::spawn(move || {
            let mut buffer = [0_u8; 8192];
            loop {
                match reader.read(&mut buffer) {
                    Ok(0) => break,
                    Ok(size) => {
                        let data = String::from_utf8_lossy(&buffer[..size]).to_string();
                        let _ = app.emit(
                            "terminal:data",
                            TerminalDataEvent {
                                session_id: session_id.clone(),
                                data,
                            },
                        );
                    }
                    Err(_) => break,
                }
            }
            let _ = app.emit("session:exit", SessionExitEvent { session_id });
        });

        Ok(session)
    }

    pub fn write(&self, session_id: &str, data: &str) -> Result<(), String> {
        let sessions = self.sessions.lock().expect("terminal sessions lock poisoned");
        let Some(entry) = sessions.get(session_id) else {
            return Ok(());
        };
        let result = {
            let mut writer = entry.writer.lock().expect("terminal writer lock poisoned");
            writer.write_all(data.as_bytes())
        };
        result.map_err(|error| error.to_string())
    }

    pub fn resize(&self, session_id: &str, cols: u16, rows: u16) -> Result<(), String> {
        if cols == 0 || rows == 0 {
            return Ok(());
        }
        let sessions = self.sessions.lock().expect("terminal sessions lock poisoned");
        let Some(entry) = sessions.get(session_id) else {
            return Ok(());
        };
        entry
            .master
            .resize(PtySize {
                rows,
                cols,
                pixel_width: 0,
                pixel_height: 0,
            })
            .map_err(|error| error.to_string())
    }

    pub fn rename(&self, session_id: &str, title: &str) -> Result<Option<TerminalSession>, String> {
        let title = normalize_session_title(title)?;
        let sessions = self.sessions.lock().expect("terminal sessions lock poisoned");
        let Some(entry) = sessions.get(session_id) else {
            return Ok(None);
        };

        let mut session = entry.session.lock().expect("terminal session lock poisoned");
        session.title = title;
        Ok(Some(session.clone()))
    }

    pub fn close(&self, session_id: &str) -> Result<bool, String> {
        let Some(entry) = self
            .sessions
            .lock()
            .expect("terminal sessions lock poisoned")
            .remove(session_id)
        else {
            return Ok(false);
        };

        entry
            .child
            .lock()
            .expect("terminal child lock poisoned")
            .kill()
            .map_err(|error| error.to_string())?;
        Ok(true)
    }
}

fn normalize_session_title(title: &str) -> Result<String, String> {
    let title = title.trim();
    if title.is_empty() {
        return Err("Session title is required".to_string());
    }
    Ok(title.to_string())
}

fn line_ending() -> &'static str {
    if cfg!(windows) {
        "\r"
    } else {
        "\n"
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn line_ending_matches_current_platform() {
        if cfg!(windows) {
            assert_eq!(line_ending(), "\r");
        } else {
            assert_eq!(line_ending(), "\n");
        }
    }

    #[test]
    fn starts_with_no_sessions() {
        let manager = TerminalManager::new("cmd.exe".to_string());

        assert!(manager.list_sessions().is_empty());
    }

    #[test]
    fn normalizes_session_title_for_rename() {
        assert_eq!(normalize_session_title("  API server  ").unwrap(), "API server");
        assert!(normalize_session_title("   ").is_err());
    }
}
