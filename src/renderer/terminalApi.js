import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { open } from "@tauri-apps/plugin-dialog";

function isTauriRuntime() {
  return Boolean(window.__TAURI_INTERNALS__);
}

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

function createTauriApi() {
  return {
    getConfig: () => invoke("get_config"),
    updateConfig: (patch) => invoke("update_config", { patch }),
    addProject: (input) => invoke("add_project", { input }),
    removeProject: (projectId) => invoke("remove_project", { projectId }),
    listSessions: () => invoke("list_sessions"),
    createSession: (input) => invoke("create_session", { input }),
    closeSession: (sessionId) => invoke("close_session", { sessionId }),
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
}

export const terminalApi = isTauriRuntime() ? createTauriApi() : window.terminalManager;
