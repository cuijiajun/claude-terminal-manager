const { clipboard, contextBridge, ipcRenderer } = require("electron");

function subscribe(channel, callback) {
  const listener = (_event, payload) => callback(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

contextBridge.exposeInMainWorld("terminalManager", {
  getConfig: () => ipcRenderer.invoke("config:get"),
  updateConfig: (patch) => ipcRenderer.invoke("config:update", patch),
  addProject: (input) => ipcRenderer.invoke("project:add", input),
  removeProject: (projectId) => ipcRenderer.invoke("project:remove", projectId),
  pickDirectory: () => ipcRenderer.invoke("dialog:pick-directory"),
  createSession: (input) => ipcRenderer.invoke("session:create", input),
  listSessions: () => ipcRenderer.invoke("session:list"),
  closeSession: (sessionId) => ipcRenderer.invoke("session:close", sessionId),
  writeTerminal: (sessionId, data) => ipcRenderer.send("terminal:write", { sessionId, data }),
  resizeTerminal: (sessionId, cols, rows) => ipcRenderer.send("terminal:resize", { sessionId, cols, rows }),
  writeClipboardText: (text) => clipboard.writeText(text),
  refreshUsage: () => ipcRenderer.invoke("usage:refresh"),
  onTerminalData: (callback) => subscribe("terminal:data", callback),
  onClaudeNewlineShortcut: (callback) => subscribe("terminal:claude-newline-shortcut", callback),
  onSessionExit: (callback) => subscribe("session:exit", callback)
});
