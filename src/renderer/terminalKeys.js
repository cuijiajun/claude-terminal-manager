// Claude reads ESC + CR as the soft-newline shortcut.
export const CLAUDE_NEWLINE_SEQUENCE = "\x1b\r";

export function shouldInsertClaudeNewline(event) {
  return (
    event.type === "keydown" &&
    event.ctrlKey === true &&
    event.altKey !== true &&
    event.metaKey !== true &&
    (event.key === "Enter" || event.keyCode === 13)
  );
}
