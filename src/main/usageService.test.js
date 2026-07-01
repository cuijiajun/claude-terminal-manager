import { describe, expect, it } from "vitest";
import { buildUsageCommands, refreshUsage, runUsageCommand, toExecutableCommand } from "./usageService.js";

describe("buildUsageCommands", () => {
  it("builds daily, weekly, blocks, and configurable claude usage commands", () => {
    expect(
      buildUsageCommands({
        today: "20260630",
        claudeUsageCommands: {
          fiveHour: "claude status --window 5h",
          week: "claude status --week"
        }
      })
    ).toEqual([
      { key: "today", label: "Today", command: "ccusage", args: ["daily", "--since", "20260630", "--json"] },
      { key: "week", label: "Week", command: "ccusage", args: ["weekly", "--json"] },
      { key: "fiveHour", label: "5-hour block", command: "ccusage", args: ["blocks", "--json"] },
      {
        key: "claudeFiveHour",
        label: "Claude 5h",
        command: "claude",
        args: ["status", "--window", "5h"]
      },
      { key: "claudeWeek", label: "Claude week", command: "claude", args: ["status", "--week"] }
    ]);
  });

  it("omits optional claude command slots when they are not configured", () => {
    expect(
      buildUsageCommands({
        today: "20260630",
        claudeUsageCommands: { fiveHour: "", week: "" }
      }).map((item) => item.key)
    ).toEqual(["today", "week", "fiveHour"]);
  });
});

describe("runUsageCommand", () => {
  it("returns parsed JSON for successful commands", async () => {
    const result = await runUsageCommand({
      execFile: (_command, _args, _options, callback) => callback(null, "{\"totalCost\":1.25}", ""),
      command: "ccusage",
      args: ["daily"],
      timeoutMs: 1000
    });

    expect(result).toEqual({
      status: "ok",
      raw: "{\"totalCost\":1.25}",
      data: { totalCost: 1.25 }
    });
  });

  it("returns timeout status when the child process times out", async () => {
    const result = await runUsageCommand({
      execFile: (_command, _args, options, callback) => {
        callback(Object.assign(new Error("timed out"), { killed: true, signal: "SIGTERM" }), "", "");
        expect(options.timeout).toBe(1000);
      },
      command: "ccusage",
      args: ["daily"],
      timeoutMs: 1000
    });

    expect(result.status).toBe("timeout");
  });
});

describe("toExecutableCommand", () => {
  it("wraps commands through cmd.exe on Windows so .cmd shims can run", () => {
    expect(toExecutableCommand("ccusage", ["daily", "--since", "20260630"], "win32")).toEqual({
      command: "cmd.exe",
      args: ["/d", "/c", "ccusage daily --since 20260630"]
    });
  });

  it("leaves commands unchanged on non-Windows platforms", () => {
    expect(toExecutableCommand("ccusage", ["daily"], "linux")).toEqual({
      command: "ccusage",
      args: ["daily"]
    });
  });
});

describe("refreshUsage", () => {
  it("filters daily by today's date and keeps weekly as a full week report", async () => {
    const calls = [];
    const result = await refreshUsage({
      execFile: (command, args, _options, callback) => {
        calls.push([command, args]);
        callback(null, "{\"ok\":true}", "");
      },
      now: new Date(2026, 5, 30),
      timeoutMs: 2000,
      platform: "linux",
      claudeUsageCommands: {
        fiveHour: "claude status --window 5h",
        week: "claude status --week"
      }
    });

    expect(calls[0]).toEqual(["ccusage", ["daily", "--since", "20260630", "--json"]]);
    expect(calls[1]).toEqual(["ccusage", ["weekly", "--json"]]);
    expect(result.generatedAt).toEqual(expect.any(String));
    expect(result.items.today.status).toBe("ok");
    expect(result.items.claudeWeek.status).toBe("ok");
  });

  it("uses cmd.exe on Windows when refreshing usage", async () => {
    const calls = [];

    await refreshUsage({
      execFile: (command, args, _options, callback) => {
        calls.push([command, args]);
        callback(null, "{\"ok\":true}", "");
      },
      now: new Date(2026, 5, 30),
      timeoutMs: 2000,
      platform: "win32"
    });

    expect(calls[0]).toEqual([
      "cmd.exe",
      ["/d", "/c", "ccusage daily --since 20260630 --json"]
    ]);
    expect(calls[1]).toEqual(["cmd.exe", ["/d", "/c", "ccusage weekly --json"]]);
  });
});
