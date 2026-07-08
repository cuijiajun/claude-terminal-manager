export function shouldCopyTerminalSelection(event, selectedText) {
  return (
    event.type === "keydown" &&
    event.ctrlKey === true &&
    event.altKey !== true &&
    event.metaKey !== true &&
    event.shiftKey !== true &&
    event.key?.toLowerCase() === "c" &&
    selectedText.length > 0
  );
}

export function copyTerminalSelection(selectedText, clipboard) {
  if (!selectedText) {
    return false;
  }

  clipboard.writeText(selectedText);
  return true;
}
