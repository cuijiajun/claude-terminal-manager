import { DEFAULT_CONFIG } from "../shared/defaults.js";

export { DEFAULT_CONFIG };

const LEGACY_CLAUDE_USAGE_COMMANDS = new Set(["claude usage 5h", "claude usage week"]);
const LEGACY_USAGE_REFRESH_SECONDS = 60;

function normalizeClaudeUsageCommand(command) {
  if (typeof command !== "string") {
    return "";
  }

  const trimmed = command.trim();
  return LEGACY_CLAUDE_USAGE_COMMANDS.has(trimmed) ? "" : trimmed;
}

function normalizeUsageRefreshSeconds(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return DEFAULT_CONFIG.usageRefreshSeconds;
  }

  return seconds === LEGACY_USAGE_REFRESH_SECONDS ? DEFAULT_CONFIG.usageRefreshSeconds : seconds;
}

function normalizeProject(project) {
  if (!project || typeof project !== "object") {
    return null;
  }

  const id = typeof project.id === "string" ? project.id : "";
  const name = typeof project.name === "string" ? project.name.trim() : "";
  const cwd = typeof project.cwd === "string" ? project.cwd.trim() : "";
  const command =
    typeof project.command === "string" && project.command.trim()
      ? project.command.trim()
      : DEFAULT_CONFIG.defaultCommand;

  if (!id || !name || !cwd) {
    return null;
  }

  return { id, name, cwd, command };
}

export function normalizeConfig(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ...DEFAULT_CONFIG, projects: [] };
  }

  const projects = Array.isArray(value.projects)
    ? value.projects.map(normalizeProject).filter(Boolean)
    : [];

  const claudeUsageCommands =
    value.claudeUsageCommands && typeof value.claudeUsageCommands === "object"
      ? {
          ...DEFAULT_CONFIG.claudeUsageCommands,
          fiveHour: normalizeClaudeUsageCommand(value.claudeUsageCommands.fiveHour),
          week: normalizeClaudeUsageCommand(value.claudeUsageCommands.week)
        }
      : DEFAULT_CONFIG.claudeUsageCommands;

  return {
    defaultShell:
      typeof value.defaultShell === "string" && value.defaultShell.trim()
        ? value.defaultShell.trim()
        : DEFAULT_CONFIG.defaultShell,
    defaultCommand:
      typeof value.defaultCommand === "string" && value.defaultCommand.trim()
        ? value.defaultCommand.trim()
        : DEFAULT_CONFIG.defaultCommand,
    usageRefreshSeconds: normalizeUsageRefreshSeconds(value.usageRefreshSeconds),
    usageTimeoutMs:
      Number.isFinite(value.usageTimeoutMs) && value.usageTimeoutMs > 0
        ? value.usageTimeoutMs
        : DEFAULT_CONFIG.usageTimeoutMs,
    projects,
    claudeUsageCommands
  };
}

export function mergeConfigPatch(current, patch) {
  return normalizeConfig({
    ...current,
    ...patch,
    claudeUsageCommands: {
      ...(current?.claudeUsageCommands || DEFAULT_CONFIG.claudeUsageCommands),
      ...(patch?.claudeUsageCommands || {})
    },
    projects: patch?.projects || current?.projects || []
  });
}

export function createConfigStore({ fs, path, configPath }) {
  function loadConfig() {
    try {
      if (!fs.existsSync(configPath)) {
        return normalizeConfig({});
      }

      return normalizeConfig(JSON.parse(fs.readFileSync(configPath, "utf8")));
    } catch {
      return normalizeConfig({});
    }
  }

  function saveConfig(config) {
    const normalized = normalizeConfig(config);
    fs.mkdirSync(path.dirname(configPath), { recursive: true });
    fs.writeFileSync(configPath, `${JSON.stringify(normalized, null, 2)}\n`, "utf8");
    return normalized;
  }

  return { loadConfig, saveConfig };
}
