import { execFile as nodeExecFile } from "node:child_process";
import { DEFAULT_CONFIG } from "../shared/defaults.js";
import { formatUsageDate } from "../shared/date.js";

function splitCommandLine(commandLine) {
  return commandLine.trim().split(/\s+/).filter(Boolean);
}

function commandFromLine(key, label, commandLine) {
  const [command, ...args] = splitCommandLine(commandLine);
  if (!command) {
    return null;
  }

  return { key, label, command, args };
}

export function buildUsageCommands({
  today = formatUsageDate(),
  claudeUsageCommands = DEFAULT_CONFIG.claudeUsageCommands
} = {}) {
  return [
    { key: "today", label: "Today", command: "ccusage", args: ["daily", "--since", today, "--json"] },
    { key: "week", label: "Week", command: "ccusage", args: ["weekly", "--json"] },
    { key: "fiveHour", label: "5-hour block", command: "ccusage", args: ["blocks", "--json"] },
    commandFromLine("claudeFiveHour", "Claude 5h", claudeUsageCommands.fiveHour),
    commandFromLine("claudeWeek", "Claude week", claudeUsageCommands.week)
  ].filter(Boolean);
}

function parseJsonOrText(stdout) {
  const raw = stdout.trim();
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

function quoteCmdArg(value) {
  const text = String(value);
  if (!/[\s&()<>^|"]/u.test(text)) {
    return text;
  }

  return `"${text.replace(/"/g, '""')}"`;
}

export function toExecutableCommand(command, args, platform = process.platform) {
  if (platform !== "win32") {
    return { command, args };
  }

  return {
    command: "cmd.exe",
    args: ["/d", "/c", [command, ...args].map(quoteCmdArg).join(" ")]
  };
}

export function runUsageCommand({ execFile = nodeExecFile, command, args, timeoutMs, platform = process.platform }) {
  return new Promise((resolve) => {
    const executable = toExecutableCommand(command, args, platform);

    execFile(
      executable.command,
      executable.args,
      {
        timeout: timeoutMs,
        windowsHide: true,
        maxBuffer: 1024 * 1024 * 10
      },
      (error, stdout = "", stderr = "") => {
        const raw = stdout.trim();

        if (error) {
          const isTimeout = error.killed || error.signal === "SIGTERM" || /timed out/i.test(error.message);
          resolve({
            status: isTimeout ? "timeout" : "error",
            raw,
            error: stderr.trim() || error.message
          });
          return;
        }

        resolve({
          status: "ok",
          raw,
          data: parseJsonOrText(stdout)
        });
      }
    );
  });
}

export async function refreshUsage({
  execFile = nodeExecFile,
  now = new Date(),
  timeoutMs = DEFAULT_CONFIG.usageTimeoutMs,
  claudeUsageCommands = DEFAULT_CONFIG.claudeUsageCommands,
  platform = process.platform
} = {}) {
  const commands = buildUsageCommands({
    today: formatUsageDate(now),
    claudeUsageCommands
  });

  const results = await Promise.all(
    commands.map(async (item) => [
      item.key,
      {
        label: item.label,
        command: [item.command, ...item.args].join(" "),
        ...(await runUsageCommand({
          execFile,
          command: item.command,
          args: item.args,
          timeoutMs,
          platform
        }))
      }
    ])
  );

  return {
    generatedAt: now.toISOString(),
    items: Object.fromEntries(results)
  };
}
