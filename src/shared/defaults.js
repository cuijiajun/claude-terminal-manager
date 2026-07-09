export const DEFAULT_CONFIG = Object.freeze({
  defaultShell: "cmd.exe",
  defaultCommand: "claude --permission-mode=bypassPermissions -c",
  usageRefreshSeconds: 600,
  usageTimeoutMs: 20000,
  projects: [],
  claudeUsageCommands: {
    fiveHour: "",
    week: ""
  }
});

export function createId(prefix = "id") {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
