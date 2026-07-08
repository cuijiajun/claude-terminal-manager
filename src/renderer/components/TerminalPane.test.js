import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

describe("TerminalPane behavior wiring", () => {
  it("wires copy shortcuts, context-menu copy, and focus after session changes", () => {
    const source = fs.readFileSync(path.join(process.cwd(), "src/renderer/components/TerminalPane.jsx"), "utf8");

    expect(source).toContain("customKeyEventHandler");
    expect(source).toContain("contextmenu");
    expect(source).toContain("terminal.focus()");
    expect(source).toContain("onClaudeNewlineShortcut");
  });
});
