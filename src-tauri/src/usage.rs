use std::{
    collections::HashMap,
    io::Read,
    process::{Command, Stdio},
    thread,
    time::{Duration, Instant},
};

use chrono::Local;
use serde::Serialize;
use serde_json::Value;

use crate::config::{AppConfig, ClaudeUsageCommands};

#[derive(Clone, Debug, PartialEq)]
pub struct UsageCommand {
    pub key: String,
    pub label: String,
    pub command: String,
    pub args: Vec<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UsageItem {
    pub label: String,
    pub command: String,
    pub status: String,
    pub raw: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub data: Option<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UsageSummary {
    pub generated_at: String,
    pub items: HashMap<String, UsageItem>,
}

pub fn today_usage_date() -> String {
    Local::now().format("%Y%m%d").to_string()
}

pub fn build_usage_commands(today: &str, claude_commands: &ClaudeUsageCommands) -> Vec<UsageCommand> {
    let mut commands = vec![
        UsageCommand {
            key: "today".to_string(),
            label: "Today".to_string(),
            command: "ccusage".to_string(),
            args: vec!["daily".to_string(), "--since".to_string(), today.to_string(), "--json".to_string()],
        },
        UsageCommand {
            key: "week".to_string(),
            label: "Week".to_string(),
            command: "ccusage".to_string(),
            args: vec!["weekly".to_string(), "--json".to_string()],
        },
        UsageCommand {
            key: "fiveHour".to_string(),
            label: "5-hour block".to_string(),
            command: "ccusage".to_string(),
            args: vec!["blocks".to_string(), "--json".to_string()],
        },
    ];

    if let Some(command) = command_from_line("claudeFiveHour", "Claude 5h", &claude_commands.five_hour) {
        commands.push(command);
    }
    if let Some(command) = command_from_line("claudeWeek", "Claude week", &claude_commands.week) {
        commands.push(command);
    }

    commands
}

pub fn refresh_usage(config: &AppConfig) -> Result<UsageSummary, String> {
    let mut items = HashMap::new();
    for command in build_usage_commands(&today_usage_date(), &config.claude_usage_commands) {
        let key = command.key.clone();
        items.insert(key, run_usage_command(command, config.usage_timeout_ms));
    }

    Ok(UsageSummary {
        generated_at: Local::now().to_rfc3339(),
        items,
    })
}

fn command_from_line(key: &str, label: &str, line: &str) -> Option<UsageCommand> {
    let parts = split_command_line(line);
    let (command, args) = parts.split_first()?;
    Some(UsageCommand {
        key: key.to_string(),
        label: label.to_string(),
        command: command.to_string(),
        args: args.to_vec(),
    })
}

fn split_command_line(line: &str) -> Vec<String> {
    line.split_whitespace().map(str::to_string).collect()
}

fn run_usage_command(command: UsageCommand, timeout_ms: u64) -> UsageItem {
    let display_command = std::iter::once(command.command.clone())
        .chain(command.args.clone())
        .collect::<Vec<_>>()
        .join(" ");

    let mut executable = if cfg!(windows) {
        let mut cmd = Command::new("cmd.exe");
        cmd.arg("/d").arg("/c").arg(&display_command);
        cmd
    } else {
        let mut cmd = Command::new(&command.command);
        cmd.args(&command.args);
        cmd
    };

    apply_hidden_console(&mut executable);
    executable.stdout(Stdio::piped()).stderr(Stdio::piped());
    let spawn_result = executable.spawn();
    let Ok(mut child) = spawn_result else {
        return UsageItem {
            label: command.label,
            command: display_command,
            status: "error".to_string(),
            raw: String::new(),
            data: None,
            error: Some(spawn_result.err().unwrap().to_string()),
        };
    };

    let started_at = Instant::now();
    loop {
        match child.try_wait() {
            Ok(Some(status)) => {
                let mut stdout = String::new();
                let mut stderr = String::new();
                if let Some(mut pipe) = child.stdout.take() {
                    let _ = pipe.read_to_string(&mut stdout);
                }
                if let Some(mut pipe) = child.stderr.take() {
                    let _ = pipe.read_to_string(&mut stderr);
                }
                let raw = stdout.trim().to_string();
                return UsageItem {
                    label: command.label,
                    command: display_command,
                    status: if status.success() { "ok" } else { "error" }.to_string(),
                    data: if status.success() { parse_json_or_text(&raw) } else { None },
                    raw,
                    error: if status.success() { None } else { Some(stderr.trim().to_string()) },
                };
            }
            Ok(None) if started_at.elapsed() > Duration::from_millis(timeout_ms) => {
                let _ = child.kill();
                return UsageItem {
                    label: command.label,
                    command: display_command,
                    status: "timeout".to_string(),
                    raw: String::new(),
                    data: None,
                    error: Some("Command timed out".to_string()),
                };
            }
            Ok(None) => thread::sleep(Duration::from_millis(50)),
            Err(error) => {
                return UsageItem {
                    label: command.label,
                    command: display_command,
                    status: "error".to_string(),
                    raw: String::new(),
                    data: None,
                    error: Some(error.to_string()),
                };
            }
        }
    }
}

#[cfg(windows)]
fn apply_hidden_console(command: &mut Command) {
    use std::os::windows::process::CommandExt;

    command.creation_flags(hidden_console_creation_flags());
}

#[cfg(not(windows))]
fn apply_hidden_console(_command: &mut Command) {}

fn hidden_console_creation_flags() -> u32 {
    if cfg!(windows) {
        0x08000000
    } else {
        0
    }
}

fn parse_json_or_text(raw: &str) -> Option<Value> {
    if raw.is_empty() {
        return None;
    }
    serde_json::from_str(raw).unwrap_or_else(|_| Value::String(raw.to_string())).into()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn windows_usage_commands_run_without_a_console_window() {
        if cfg!(windows) {
            assert_eq!(hidden_console_creation_flags(), 0x08000000);
        } else {
            assert_eq!(hidden_console_creation_flags(), 0);
        }
    }

    #[test]
    fn builds_ccusage_and_custom_claude_commands() {
        let commands = build_usage_commands(
            "20260708",
            &ClaudeUsageCommands {
                five_hour: "claude usage 5h".to_string(),
                week: "claude usage week".to_string(),
            },
        );

        assert_eq!(commands[0].command, "ccusage");
        assert_eq!(commands[0].args, vec!["daily", "--since", "20260708", "--json"]);
        assert!(commands.iter().any(|command| command.key == "claudeFiveHour"));
        assert!(commands.iter().any(|command| command.key == "claudeWeek"));
    }

    #[test]
    fn skips_blank_custom_commands() {
        let commands = build_usage_commands(
            "20260708",
            &ClaudeUsageCommands {
                five_hour: " ".to_string(),
                week: String::new(),
            },
        );

        assert_eq!(commands.len(), 3);
    }
}
