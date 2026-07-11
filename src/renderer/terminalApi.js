import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { open } from "@tauri-apps/plugin-dialog";

function subscribeTauri(eventName, callback) {
  let disposed = false;
  let unlisten = null;

  listen(eventName, (event) => callback(event.payload)).then((nextUnlisten) => {
    if (disposed) {
      nextUnlisten();
      return;
    }
    unlisten = nextUnlisten;
  });

  return () => {
    disposed = true;
    if (unlisten) {
      unlisten();
    }
  };
}

export const terminalApi = {
  getConfig: () => invoke("get_config"),
  updateConfig: (patch) => invoke("update_config", { patch }),
  addProject: (input) => invoke("add_project", { input }),
  removeProject: (projectId) => invoke("remove_project", { projectId }),
  listSessions: () => invoke("list_sessions"),
  createSession: (input) => invoke("create_session", { input }),
  restartSession: (sessionId) => invoke("restart_session", { sessionId }),
  closeSession: (sessionId) => invoke("close_session", { sessionId }),
  renameSession: (sessionId, title) => invoke("rename_session", { sessionId, title }),
  markSessionExited: (sessionId) => invoke("mark_session_exited", { sessionId }),
  openDirectory: (path) => invoke("open_directory", { path }),
  writeTerminal: (sessionId, data) => invoke("write_terminal", { sessionId, data }),
  resizeTerminal: (sessionId, cols, rows) => invoke("resize_terminal", { sessionId, cols, rows }),
  writeClipboardText: (text) => navigator.clipboard?.writeText(text),
  refreshUsage: () => invoke("refresh_usage"),
  pickDirectory: async () => {
    const selected = await open({ directory: true, multiple: false });
    return Array.isArray(selected) ? selected[0] || null : selected;
  },
  onTerminalData: (callback) => subscribeTauri("terminal:data", callback),
  onSessionExit: (callback) => subscribeTauri("session:exit", callback),
  onClaudeNewlineShortcut: () => () => {}
};
