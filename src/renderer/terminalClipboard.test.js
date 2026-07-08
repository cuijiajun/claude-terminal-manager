import { describe, expect, it, vi } from "vitest";
import { copyTerminalSelection, shouldCopyTerminalSelection } from "./terminalClipboard.js";

describe("terminal clipboard behavior", () => {
  it("copies on Ctrl+C only when the terminal has a selection", () => {
    const ctrlC = { type: "keydown", key: "c", ctrlKey: true, altKey: false, metaKey: false, shiftKey: false };

    expect(shouldCopyTerminalSelection(ctrlC, "selected text")).toBe(true);
    expect(shouldCopyTerminalSelection(ctrlC, "")).toBe(false);
  });

  it("does not treat Ctrl+Shift+C or unrelated keys as copy shortcuts", () => {
    expect(
      shouldCopyTerminalSelection(
        { type: "keydown", key: "c", ctrlKey: true, altKey: false, metaKey: false, shiftKey: true },
        "selected text"
      )
    ).toBe(false);

    expect(
      shouldCopyTerminalSelection(
        { type: "keydown", key: "v", ctrlKey: true, altKey: false, metaKey: false, shiftKey: false },
        "selected text"
      )
    ).toBe(false);
  });

  it("copies selected text to the provided clipboard writer", () => {
    const clipboard = { writeText: vi.fn() };

    expect(copyTerminalSelection("selected text", clipboard)).toBe(true);
    expect(clipboard.writeText).toHaveBeenCalledWith("selected text");
  });

  it("does not copy when no text is selected", () => {
    const clipboard = { writeText: vi.fn() };

    expect(copyTerminalSelection("", clipboard)).toBe(false);
    expect(clipboard.writeText).not.toHaveBeenCalled();
  });
});
