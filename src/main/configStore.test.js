import { describe, expect, it } from "vitest";
import { createConfigStore, DEFAULT_CONFIG, mergeConfigPatch, normalizeConfig } from "./configStore.js";

function createMemoryFs(files = {}) {
  return {
    files: { ...files },
    existsSync(path) {
      return Object.prototype.hasOwnProperty.call(this.files, path);
    },
    readFileSync(path) {
      return this.files[path];
    },
    mkdirSync() {},
    writeFileSync(path, content) {
      this.files[path] = content;
    }
  };
}

describe("normalizeConfig", () => {
  it("fills missing settings from defaults", () => {
    const config = normalizeConfig({
      defaultCommand: "claude --continue",
      projects: [{ id: "p1", name: "One", cwd: "E:\\one", command: "claude" }]
    });

    expect(config).toEqual({
      ...DEFAULT_CONFIG,
      defaultCommand: "claude --continue",
      projects: [{ id: "p1", name: "One", cwd: "E:\\one", command: "claude" }]
    });
  });

  it("returns defaults for malformed config", () => {
    expect(normalizeConfig(null)).toEqual(DEFAULT_CONFIG);
    expect(normalizeConfig("bad")).toEqual(DEFAULT_CONFIG);
  });

  it("migrates the old one-minute usage refresh interval to ten minutes", () => {
    const config = normalizeConfig({
      usageRefreshSeconds: 60
    });

    expect(config.usageRefreshSeconds).toBe(600);
  });
});

describe("createConfigStore", () => {
  it("loads defaults when the file is missing", () => {
    const store = createConfigStore({
      fs: createMemoryFs(),
      path: { dirname: () => "settings" },
      configPath: "settings\\config.json"
    });

    expect(store.loadConfig()).toEqual(DEFAULT_CONFIG);
  });

  it("loads defaults when JSON is malformed", () => {
    const store = createConfigStore({
      fs: createMemoryFs({ "settings\\config.json": "{bad json" }),
      path: { dirname: () => "settings" },
      configPath: "settings\\config.json"
    });

    expect(store.loadConfig()).toEqual(DEFAULT_CONFIG);
  });

  it("saves normalized config", () => {
    const fs = createMemoryFs();
    const store = createConfigStore({
      fs,
      path: { dirname: () => "settings" },
      configPath: "settings\\config.json"
    });

    store.saveConfig({ defaultCommand: "claude --continue" });

    expect(JSON.parse(fs.files["settings\\config.json"])).toEqual({
      ...DEFAULT_CONFIG,
      defaultCommand: "claude --continue"
    });
  });
});

describe("mergeConfigPatch", () => {
  it("merges default command and nested claude usage commands without dropping projects", () => {
    const merged = mergeConfigPatch(
      {
        ...DEFAULT_CONFIG,
        projects: [{ id: "p1", name: "One", cwd: "E:\\one", command: "claude" }]
      },
      {
        defaultCommand: "claude --continue",
        claudeUsageCommands: {
          fiveHour: "claude status --window 5h"
        }
      }
    );

    expect(merged).toEqual({
      ...DEFAULT_CONFIG,
      defaultCommand: "claude --continue",
      projects: [{ id: "p1", name: "One", cwd: "E:\\one", command: "claude" }],
      claudeUsageCommands: {
        ...DEFAULT_CONFIG.claudeUsageCommands,
        fiveHour: "claude status --window 5h"
      }
    });
  });
});
