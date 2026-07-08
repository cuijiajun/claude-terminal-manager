import { describe, expect, it } from "vitest";
import { CLAUDE_NEWLINE_SEQUENCE, shouldInsertClaudeNewline } from "./terminalKeys.js";

describe("Ctrl+Enter newline for Claude", () => {
  it("treats Ctrl+Enter keydown as a newline insertion", () => {
    expect(
      shouldInsertClaudeNewline({ type: "keydown", key: "Enter", ctrlKey: true, altKey: false, metaKey: false })
    ).toBe(true);

    expect(
      shouldInsertClaudeNewline({ type: "keydown", keyCode: 13, ctrlKey: true, altKey: false, metaKey: false })
    ).toBe(true);
  });

  it("ignores plain Enter and other modifier combinations", () => {
    expect(
      shouldInsertClaudeNewline({ type: "keydown", key: "Enter", ctrlKey: false, altKey: false, metaKey: false })
    ).toBe(false);

    expect(
      shouldInsertClaudeNewline({ type: "keydown", key: "Enter", ctrlKey: true, altKey: true, metaKey: false })
    ).toBe(false);

    expect(
      shouldInsertClaudeNewline({ type: "keyup", key: "Enter", ctrlKey: true, altKey: false, metaKey: false })
    ).toBe(false);
  });

  it("sends the Meta+Enter byte sequence that Claude reads as a soft newline", () => {
    expect(CLAUDE_NEWLINE_SEQUENCE).toBe("\x1b\r");
  });
});
