use std::{
    collections::HashSet,
    fs,
    path::PathBuf,
    sync::Mutex,
};

use crate::terminal::TerminalSession;

pub struct SessionHistoryStore {
    path: PathBuf,
    lock: Mutex<()>,
}

impl SessionHistoryStore {
    pub fn new(path: PathBuf) -> Self {
        Self {
            path,
            lock: Mutex::new(()),
        }
    }

    pub fn load(&self) -> Vec<TerminalSession> {
        let _guard = self.lock.lock().expect("session history lock poisoned");
        load_records_from_path(&self.path)
    }

    pub fn get(&self, session_id: &str) -> Option<TerminalSession> {
        let _guard = self.lock.lock().expect("session history lock poisoned");
        load_records_from_path(&self.path)
            .into_iter()
            .find(|record| record.id == session_id)
    }

    pub fn save_all(&self, records: &[TerminalSession]) -> Result<(), String> {
        let _guard = self.lock.lock().expect("session history lock poisoned");
        save_records_to_path(&self.path, records)
    }

    pub fn upsert(&self, session: &TerminalSession) -> Result<(), String> {
        let _guard = self.lock.lock().expect("session history lock poisoned");
        let mut records = load_records_from_path(&self.path);
        upsert_session_record(&mut records, session.clone());
        save_records_to_path(&self.path, &records)
    }

    pub fn rename(&self, session_id: &str, title: &str) -> Result<Option<TerminalSession>, String> {
        let _guard = self.lock.lock().expect("session history lock poisoned");
        let mut records = load_records_from_path(&self.path);
        let Some(record) = records.iter_mut().find(|record| record.id == session_id) else {
            return Ok(None);
        };
        record.title = title.trim().to_string();
        let updated = record.clone();
        save_records_to_path(&self.path, &records)?;
        Ok(Some(updated))
    }

    pub fn mark_status(&self, session_id: &str, status: &str) -> Result<Option<TerminalSession>, String> {
        let _guard = self.lock.lock().expect("session history lock poisoned");
        let mut records = load_records_from_path(&self.path);
        let Some(record) = records.iter_mut().find(|record| record.id == session_id) else {
            return Ok(None);
        };
        record.status = normalize_status(status);
        record.last_activity_at = chrono::Local::now().to_rfc3339();
        let updated = record.clone();
        save_records_to_path(&self.path, &records)?;
        Ok(Some(updated))
    }

    pub fn remove(&self, session_id: &str) -> Result<Option<TerminalSession>, String> {
        let _guard = self.lock.lock().expect("session history lock poisoned");
        let mut records = load_records_from_path(&self.path);
        let Some(index) = records.iter().position(|record| record.id == session_id) else {
            return Ok(None);
        };
        let removed = records.remove(index);
        save_records_to_path(&self.path, &records)?;
        Ok(Some(removed))
    }
}

pub fn merge_session_records(history: Vec<TerminalSession>, running: Vec<TerminalSession>) -> Vec<TerminalSession> {
    let mut seen = HashSet::new();
    let mut merged = Vec::new();

    for record in history.into_iter().filter_map(normalize_record) {
        seen.insert(record.id.clone());
        if let Some(active) = running.iter().find(|session| session.id == record.id) {
            merged.push(active.clone());
        } else {
            merged.push(TerminalSession {
                status: "exited".to_string(),
                ..record
            });
        }
    }

    for session in running {
        if !seen.contains(&session.id) {
            merged.push(session);
        }
    }

    merged
}

fn load_records_from_path(path: &PathBuf) -> Vec<TerminalSession> {
    let Ok(raw) = fs::read_to_string(path) else {
        return Vec::new();
    };

    serde_json::from_str::<Vec<TerminalSession>>(&raw)
        .map(|records| records.into_iter().filter_map(normalize_record).collect())
        .unwrap_or_default()
}

fn save_records_to_path(path: &PathBuf, records: &[TerminalSession]) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|error| error.to_string())?;
    }
    let raw = serde_json::to_string_pretty(records).map_err(|error| error.to_string())?;
    fs::write(path, format!("{raw}\n")).map_err(|error| error.to_string())
}

fn upsert_session_record(records: &mut Vec<TerminalSession>, session: TerminalSession) {
    if let Some(record) = records.iter_mut().find(|record| record.id == session.id) {
        *record = session;
        return;
    }

    records.push(session);
}

fn normalize_record(record: TerminalSession) -> Option<TerminalSession> {
    let id = record.id.trim();
    let title = record.title.trim();
    let cwd = record.cwd.trim();
    if id.is_empty() || title.is_empty() || cwd.is_empty() {
        return None;
    }

    let created_at = non_empty(record.created_at, chrono::Local::now().to_rfc3339());
    Some(TerminalSession {
        id: id.to_string(),
        title: title.to_string(),
        cwd: cwd.to_string(),
        command: record.command.trim().to_string(),
        status: normalize_status(&record.status),
        last_activity_at: non_empty(record.last_activity_at, created_at.clone()),
        created_at,
    })
}

fn normalize_status(status: &str) -> String {
    if status.trim() == "running" {
        "running".to_string()
    } else {
        "exited".to_string()
    }
}

fn non_empty(value: String, fallback: String) -> String {
    let trimmed = value.trim();
    if trimmed.is_empty() {
        fallback
    } else {
        trimmed.to_string()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::terminal::TerminalSession;

    fn session(id: &str, status: &str) -> TerminalSession {
        TerminalSession {
            id: id.to_string(),
            title: format!("Session {id}"),
            cwd: "E:/workspace/demo".to_string(),
            command: "claude --permission-mode=bypassPermissions -c".to_string(),
            status: status.to_string(),
            created_at: "2026-07-11T10:00:00+08:00".to_string(),
            last_activity_at: "2026-07-11T10:00:00+08:00".to_string(),
        }
    }

    #[test]
    fn saves_and_loads_session_records() {
        let dir = tempfile::tempdir().expect("temp dir");
        let store = SessionHistoryStore::new(dir.path().join("session-history.json"));
        let record = session("session-1", "running");

        store.upsert(&record).expect("session record should save");

        assert_eq!(store.load(), vec![record]);
    }

    #[test]
    fn marks_stale_running_records_as_exited_when_not_active() {
        let records = merge_session_records(vec![session("session-1", "running")], Vec::new());

        assert_eq!(records[0].status, "exited");
    }

    #[test]
    fn keeps_active_records_running() {
        let records = merge_session_records(
            vec![session("session-1", "running")],
            vec![session("session-1", "running")],
        );

        assert_eq!(records[0].status, "running");
    }

    #[test]
    fn renames_saved_session_records() {
        let dir = tempfile::tempdir().expect("temp dir");
        let store = SessionHistoryStore::new(dir.path().join("session-history.json"));
        store
            .upsert(&session("session-1", "running"))
            .expect("session record should save");

        let updated = store.rename("session-1", "Renamed").expect("session should rename");

        assert_eq!(updated.expect("updated session").title, "Renamed");
        assert_eq!(store.load()[0].title, "Renamed");
    }

    #[test]
    fn removes_saved_session_records() {
        let dir = tempfile::tempdir().expect("temp dir");
        let store = SessionHistoryStore::new(dir.path().join("session-history.json"));
        store
            .upsert(&session("session-1", "running"))
            .expect("session record should save");
        store
            .upsert(&session("session-2", "running"))
            .expect("session record should save");

        let removed = store.remove("session-1").expect("session should remove");

        assert_eq!(removed.expect("removed session").id, "session-1");
        assert_eq!(store.load(), vec![session("session-2", "running")]);
    }
}
