import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

describe("preload script", () => {
  it("uses CommonJS because Electron loads preload outside the ESM package context", () => {
    const preload = fs.readFileSync(path.join(process.cwd(), "src/preload/preload.cjs"), "utf8");

    expect(preload).toContain("require(\"electron\")");
    expect(preload).not.toMatch(/^\s*import\s/m);
  });

  it("exposes a clipboard writer for terminal copy actions", () => {
    const preload = fs.readFileSync(path.join(process.cwd(), "src/preload/preload.cjs"), "utf8");

    expect(preload).toContain("clipboard");
    expect(preload).toContain("writeClipboardText");
  });

  it("exposes a Ctrl+Enter newline shortcut subscription", () => {
    const preload = fs.readFileSync(path.join(process.cwd(), "src/preload/preload.cjs"), "utf8");

    expect(preload).toContain("onClaudeNewlineShortcut");
    expect(preload).toContain("terminal:claude-newline-shortcut");
  });
});
