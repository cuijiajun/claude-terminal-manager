import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

describe("main process window config", () => {
  it("loads the CommonJS preload file", () => {
    const main = fs.readFileSync(path.join(process.cwd(), "src/main/main.js"), "utf8");

    expect(main).toContain("../preload/preload.cjs");
    expect(main).not.toContain("../preload/preload.js");
  });

  it("guards Ctrl+Enter at the window layer so it is reserved for Claude newlines", () => {
    const main = fs.readFileSync(path.join(process.cwd(), "src/main/main.js"), "utf8");

    expect(main).toContain("before-input-event");
    expect(main).toContain("terminal:claude-newline-shortcut");
  });

  it("uses the Claude logo for the packaged Windows icon and runtime window icon", () => {
    const main = fs.readFileSync(path.join(process.cwd(), "src/main/main.js"), "utf8");
    const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), "package.json"), "utf8"));

    expect(fs.existsSync(path.join(process.cwd(), "claudelogo.svg"))).toBe(true);
    expect(fs.existsSync(path.join(process.cwd(), "claudelogo.png"))).toBe(true);
    expect(main).toContain("claudelogo.png");
    expect(pkg.build.win.icon).toBe("claudelogo.svg");
    expect(pkg.build.files).toEqual(expect.arrayContaining(["claudelogo.png", "claudelogo.svg"]));
  });
});
