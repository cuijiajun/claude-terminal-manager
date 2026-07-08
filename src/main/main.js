import { app, BrowserWindow, dialog, ipcMain } from "electron";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createConfigStore, mergeConfigPatch } from "./configStore.js";
import { createSessionManager } from "./sessionManager.js";
import { refreshUsage } from "./usageService.js";
import { addProject, removeProject } from "../shared/projectStore.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appIconPath = path.join(__dirname, "../../claudelogo.png");

let mainWindow;
let configStore;
let sessionManager;

function isClaudeNewlineShortcut(input) {
  return (
    input.type === "keyDown" &&
    input.control === true &&
    input.alt !== true &&
    input.meta !== true &&
    (input.key === "Enter" || input.code === "Enter" || input.keyCode === 13)
  );
}

function registerWindowShortcuts(window) {
  window.webContents.on("before-input-event", (event, input) => {
    if (!isClaudeNewlineShortcut(input)) {
      return;
    }

    event.preventDefault();
    window.webContents.send("terminal:claude-newline-shortcut");
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 820,
    minWidth: 980,
    minHeight: 620,
    title: "Claude Terminal Manager",
    icon: appIconPath,
    backgroundColor: "#101215",
    webPreferences: {
      preload: path.join(__dirname, "../preload/preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  registerWindowShortcuts(mainWindow);

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, "../../dist/index.html"));
  }

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

function loadConfigStore() {
  return createConfigStore({
    fs,
    path,
    configPath: path.join(app.getPath("userData"), "config.json")
  });
}

function send(channel, payload) {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return;
  }

  mainWindow.webContents.send(channel, payload);
}

function registerIpc() {
  ipcMain.handle("config:get", () => configStore.loadConfig());

  ipcMain.handle("config:update", (_event, patch) => {
    const config = configStore.loadConfig();
    return configStore.saveConfig(mergeConfigPatch(config, patch));
  });

  ipcMain.handle("project:add", (_event, input) => {
    const config = configStore.loadConfig();
    const projects = addProject(config.projects, input);
    return configStore.saveConfig({ ...config, projects });
  });

  ipcMain.handle("project:remove", (_event, projectId) => {
    const config = configStore.loadConfig();
    const projects = removeProject(config.projects, projectId);
    return configStore.saveConfig({ ...config, projects });
  });

  ipcMain.handle("dialog:pick-directory", async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: "选择 Claude 工作目录",
      properties: ["openDirectory", "createDirectory"]
    });

    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }

    return result.filePaths[0];
  });

  ipcMain.handle("session:create", (_event, input) => {
    if (!input.cwd || !fs.existsSync(input.cwd)) {
      throw new Error("工作目录不存在");
    }

    const config = configStore.loadConfig();
    return sessionManager.createSession({
      title: input.title || path.basename(input.cwd),
      cwd: input.cwd,
      command: input.command || config.defaultCommand
    });
  });

  ipcMain.handle("session:list", () => sessionManager.listSessions());
  ipcMain.handle("session:close", (_event, sessionId) => sessionManager.close(sessionId));

  ipcMain.on("terminal:write", (_event, { sessionId, data }) => {
    sessionManager.write(sessionId, data);
  });

  ipcMain.on("terminal:resize", (_event, { sessionId, cols, rows }) => {
    sessionManager.resize(sessionId, cols, rows);
  });

  ipcMain.handle("usage:refresh", async () => {
    const config = configStore.loadConfig();
    return refreshUsage({
      timeoutMs: config.usageTimeoutMs,
      claudeUsageCommands: config.claudeUsageCommands
    });
  });
}

app.whenReady().then(() => {
  configStore = loadConfigStore();
  sessionManager = createSessionManager({ shell: configStore.loadConfig().defaultShell });
  sessionManager.onData((event) => send("terminal:data", event));
  sessionManager.onExit((event) => send("session:exit", event));
  registerIpc();
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("before-quit", () => {
  sessionManager?.closeAll();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
