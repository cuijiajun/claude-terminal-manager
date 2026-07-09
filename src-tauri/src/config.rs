use std::{
    fs,
    path::PathBuf,
    sync::Mutex,
};

use serde::{Deserialize, Serialize};
use uuid::Uuid;

const LEGACY_DEFAULT_COMMAND: &str = "claude";
const DEFAULT_COMMAND: &str = "claude --permission-mode=bypassPermissions -c";

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ClaudeUsageCommands {
    pub five_hour: String,
    pub week: String,
}

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Project {
    pub id: String,
    pub name: String,
    pub cwd: String,
    pub command: String,
}

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppConfig {
    pub default_shell: String,
    pub default_command: String,
    pub usage_refresh_seconds: u64,
    pub usage_timeout_ms: u64,
    pub projects: Vec<Project>,
    pub claude_usage_commands: ClaudeUsageCommands,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConfigPatch {
    pub default_shell: Option<String>,
    pub default_command: Option<String>,
    pub usage_refresh_seconds: Option<u64>,
    pub usage_timeout_ms: Option<u64>,
    pub projects: Option<Vec<Project>>,
    pub claude_usage_commands: Option<ClaudeUsageCommands>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectInput {
    pub id: Option<String>,
    pub name: String,
    pub cwd: String,
    pub command: Option<String>,
}

pub struct ConfigStore {
    path: PathBuf,
    lock: Mutex<()>,
}

impl ConfigStore {
    pub fn new(path: PathBuf) -> Self {
        Self {
            path,
            lock: Mutex::new(()),
        }
    }

    pub fn load(&self) -> AppConfig {
        let _guard = self.lock.lock().expect("config lock poisoned");
        load_config_from_path(&self.path)
    }

    pub fn save(&self, config: &AppConfig) -> Result<(), String> {
        let _guard = self.lock.lock().expect("config lock poisoned");
        save_config_to_path(&self.path, config)
    }

    pub fn update(&self, patch: ConfigPatch) -> Result<AppConfig, String> {
        let _guard = self.lock.lock().expect("config lock poisoned");
        let current = load_config_from_path(&self.path);
        let next = merge_config_patch(current, patch);
        save_config_to_path(&self.path, &next)?;
        Ok(next)
    }
}

pub fn default_shell() -> String {
    if cfg!(windows) {
        "cmd.exe".to_string()
    } else {
        std::env::var("SHELL").unwrap_or_else(|_| "/bin/zsh".to_string())
    }
}

pub fn default_config() -> AppConfig {
    AppConfig {
        default_shell: default_shell(),
        default_command: DEFAULT_COMMAND.to_string(),
        usage_refresh_seconds: 600,
        usage_timeout_ms: 20_000,
        projects: Vec::new(),
        claude_usage_commands: ClaudeUsageCommands {
            five_hour: String::new(),
            week: String::new(),
        },
    }
}

pub fn normalize_config(config: AppConfig) -> AppConfig {
    let defaults = default_config();
    AppConfig {
        default_shell: non_empty(config.default_shell, defaults.default_shell),
        default_command: normalize_default_command(config.default_command, defaults.default_command),
        usage_refresh_seconds: if config.usage_refresh_seconds == 0 {
            defaults.usage_refresh_seconds
        } else {
            config.usage_refresh_seconds
        },
        usage_timeout_ms: if config.usage_timeout_ms == 0 {
            defaults.usage_timeout_ms
        } else {
            config.usage_timeout_ms
        },
        projects: config
            .projects
            .into_iter()
            .filter_map(normalize_project)
            .collect(),
        claude_usage_commands: ClaudeUsageCommands {
            five_hour: config.claude_usage_commands.five_hour.trim().to_string(),
            week: config.claude_usage_commands.week.trim().to_string(),
        },
    }
}

pub fn merge_config_patch(current: AppConfig, patch: ConfigPatch) -> AppConfig {
    normalize_config(AppConfig {
        default_shell: patch.default_shell.unwrap_or(current.default_shell),
        default_command: patch.default_command.unwrap_or(current.default_command),
        usage_refresh_seconds: patch
            .usage_refresh_seconds
            .unwrap_or(current.usage_refresh_seconds),
        usage_timeout_ms: patch.usage_timeout_ms.unwrap_or(current.usage_timeout_ms),
        projects: patch.projects.unwrap_or(current.projects),
        claude_usage_commands: patch
            .claude_usage_commands
            .unwrap_or(current.claude_usage_commands),
    })
}

pub fn add_project_to_config(mut config: AppConfig, input: ProjectInput) -> Result<AppConfig, String> {
    let name = input.name.trim();
    let cwd = input.cwd.trim();
    if name.is_empty() {
        return Err("Project name is required".to_string());
    }
    if cwd.is_empty() {
        return Err("Project directory is required".to_string());
    }

    let command = input
        .command
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .unwrap_or(DEFAULT_COMMAND)
        .to_string();

    config.projects.push(Project {
        id: input.id.unwrap_or_else(|| format!("project-{}", Uuid::new_v4())),
        name: name.to_string(),
        cwd: cwd.to_string(),
        command,
    });

    Ok(normalize_config(config))
}

pub fn remove_project_from_config(mut config: AppConfig, project_id: &str) -> AppConfig {
    config.projects.retain(|project| project.id != project_id);
    config
}

fn load_config_from_path(path: &PathBuf) -> AppConfig {
    let Ok(raw) = fs::read_to_string(path) else {
        return default_config();
    };

    serde_json::from_str::<AppConfig>(&raw)
        .map(normalize_config)
        .unwrap_or_else(|_| default_config())
}

fn save_config_to_path(path: &PathBuf, config: &AppConfig) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|error| error.to_string())?;
    }
    let raw = serde_json::to_string_pretty(&normalize_config(config.clone()))
        .map_err(|error| error.to_string())?;
    fs::write(path, format!("{raw}\n")).map_err(|error| error.to_string())
}

fn normalize_project(project: Project) -> Option<Project> {
    let id = project.id.trim();
    let name = project.name.trim();
    let cwd = project.cwd.trim();
    if id.is_empty() || name.is_empty() || cwd.is_empty() {
        return None;
    }

    Some(Project {
        id: id.to_string(),
        name: name.to_string(),
        cwd: cwd.to_string(),
        command: normalize_default_command(project.command, DEFAULT_COMMAND.to_string()),
    })
}

fn normalize_default_command(value: String, fallback: String) -> String {
    let trimmed = value.trim();
    if trimmed.is_empty() || trimmed == LEGACY_DEFAULT_COMMAND {
        fallback
    } else {
        trimmed.to_string()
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

    #[test]
    fn default_config_matches_small_terminal_manager_requirements() {
        let config = default_config();

        assert_eq!(config.default_command, "claude --permission-mode=bypassPermissions -c");
        assert_eq!(config.usage_refresh_seconds, 600);
        assert_eq!(config.usage_timeout_ms, 20_000);
        assert!(config.projects.is_empty());
    }

    #[test]
    fn migrates_legacy_default_command_to_bypass_mode() {
        let config = normalize_config(AppConfig {
            default_shell: "cmd.exe".to_string(),
            default_command: "claude".to_string(),
            usage_refresh_seconds: 600,
            usage_timeout_ms: 20_000,
            projects: Vec::new(),
            claude_usage_commands: ClaudeUsageCommands {
                five_hour: String::new(),
                week: String::new(),
            },
        });

        assert_eq!(config.default_command, "claude --permission-mode=bypassPermissions -c");
    }

    #[test]
    fn normalizes_empty_values_and_projects() {
        let config = normalize_config(AppConfig {
            default_shell: " ".to_string(),
            default_command: " claude --dangerously-skip-permissions ".to_string(),
            usage_refresh_seconds: 0,
            usage_timeout_ms: 0,
            projects: vec![
                Project {
                    id: "project-1".to_string(),
                    name: " demo ".to_string(),
                    cwd: " C:/demo ".to_string(),
                    command: " ".to_string(),
                },
                Project {
                    id: String::new(),
                    name: "bad".to_string(),
                    cwd: "C:/bad".to_string(),
                    command: "claude".to_string(),
                },
            ],
            claude_usage_commands: ClaudeUsageCommands {
                five_hour: " claude usage 5h ".to_string(),
                week: " ".to_string(),
            },
        });

        assert!(!config.default_shell.is_empty());
        assert_eq!(config.default_command, "claude --dangerously-skip-permissions");
        assert_eq!(config.usage_refresh_seconds, 600);
        assert_eq!(config.usage_timeout_ms, 20_000);
        assert_eq!(config.projects.len(), 1);
        assert_eq!(config.projects[0].name, "demo");
        assert_eq!(config.projects[0].command, "claude --permission-mode=bypassPermissions -c");
        assert_eq!(config.claude_usage_commands.five_hour, "claude usage 5h");
    }

    #[test]
    fn adds_and_removes_projects() {
        let config = add_project_to_config(
            default_config(),
            ProjectInput {
                id: Some("project-fixed".to_string()),
                name: "Demo".to_string(),
                cwd: "C:/demo".to_string(),
                command: Some("claude --permission-mode=bypassPermissions -c".to_string()),
            },
        )
        .expect("project should be added");

        assert_eq!(config.projects.len(), 1);
        assert_eq!(config.projects[0].id, "project-fixed");

        let config = remove_project_from_config(config, "project-fixed");
        assert!(config.projects.is_empty());
    }
}
