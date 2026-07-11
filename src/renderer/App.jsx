import { useEffect, useMemo, useState } from "react";
import {
  addSessionState,
  getInitialSelectedSessionId,
  markSessionExitedState,
  removeSessionState,
  renameSessionState,
  selectSessionState
} from "../shared/sessionState.js";
import { DEFAULT_CONFIG } from "../shared/defaults.js";
import Sidebar from "./components/Sidebar.jsx";
import TerminalPane from "./components/TerminalPane.jsx";
import UsageOverlay from "./components/UsageOverlay.jsx";
import { terminalApi } from "./terminalApi.js";

const api = terminalApi;

export default function App() {
  const [config, setConfig] = useState(null);
  const [sessionState, setSessionState] = useState({ sessions: [], selectedSessionId: null });
  const [terminalFocusRequest, setTerminalFocusRequest] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    api.getConfig().then(setConfig).catch((err) => setError(err.message));
    api.listSessions().then((sessions) => {
      setSessionState({
        sessions,
        selectedSessionId: getInitialSelectedSessionId(sessions)
      });
    });
  }, []);

  useEffect(() => {
    return api.onSessionExit(({ sessionId }) => {
      api.markSessionExited(sessionId).catch(() => {});
      setSessionState((state) => markSessionExitedState(state, sessionId));
    });
  }, []);

  const selectedSession = useMemo(
    () => sessionState.sessions.find((session) => session.id === sessionState.selectedSessionId) || null,
    [sessionState]
  );

  async function reloadConfig() {
    setConfig(await api.getConfig());
  }

  async function updateConfig(patch) {
    setConfig(await api.updateConfig(patch));
  }

  async function createSession(input) {
    try {
      setError("");
      const session = await api.createSession(input);
      setSessionState((state) => addSessionState(state, session));
    } catch (err) {
      setError(err.message);
    }
  }

  async function createTemporarySession() {
    const cwd = await api.pickDirectory();
    if (!cwd) {
      return;
    }

    await createSession({
      title: cwd.split(/[\\/]/).filter(Boolean).at(-1) || cwd,
      cwd,
      command: config?.defaultCommand || DEFAULT_CONFIG.defaultCommand
    });
  }

  async function addProject(input) {
    try {
      setError("");
      const nextConfig = await api.addProject(input);
      setConfig(nextConfig);
    } catch (err) {
      setError(err.message);
    }
  }

  async function removeProject(projectId) {
    const nextConfig = await api.removeProject(projectId);
    setConfig(nextConfig);
  }

  async function closeSession(sessionId) {
    await api.closeSession(sessionId);
    setSessionState((state) => removeSessionState(state, sessionId));
  }

  async function renameSession(sessionId, title) {
    try {
      setError("");
      const session = await api.renameSession(sessionId, title);
      if (session) {
        setSessionState((state) => renameSessionState(state, sessionId, session.title));
      }
    } catch (err) {
      setError(err.message);
      throw err;
    }
  }

  async function openSessionDirectory(path) {
    try {
      setError("");
      await api.openDirectory(path);
    } catch (err) {
      setError(err.message);
    }
  }

  async function selectSession(sessionId) {
    const session = sessionState.sessions.find((value) => value.id === sessionId);
    if (!session) {
      return;
    }

    if (session.status === "exited") {
      try {
        setError("");
        const restarted = await api.restartSession(sessionId);
        setSessionState((state) => ({
          sessions: state.sessions.some((value) => value.id === restarted.id)
            ? state.sessions.map((value) => (value.id === restarted.id ? restarted : value))
            : [...state.sessions, restarted],
          selectedSessionId: restarted.id
        }));
        setTerminalFocusRequest((value) => value + 1);
      } catch (err) {
        setError(err.message);
      }
      return;
    }

    setSessionState((state) => selectSessionState(state, sessionId));
    setTerminalFocusRequest((value) => value + 1);
  }

  return (
    <div className="appShell">
      <Sidebar
        config={config}
        sessions={sessionState.sessions}
        selectedSessionId={sessionState.selectedSessionId}
        onSelectSession={selectSession}
        onCloseSession={closeSession}
        onRenameSession={renameSession}
        onOpenSessionDirectory={openSessionDirectory}
        onCreateTemporarySession={createTemporarySession}
        onCreateSession={createSession}
        onAddProject={addProject}
        onRemoveProject={removeProject}
        onReloadConfig={reloadConfig}
        onUpdateConfig={updateConfig}
      />
      <main className="workspace">
        <div className="topBar">
          <div>
            <div className="eyebrow">Claude Workspace</div>
            <h1>{selectedSession?.title || "等待启动会话"}</h1>
          </div>
          {error ? <div className="errorPill">{error}</div> : null}
        </div>
        <TerminalPane session={selectedSession} focusRequest={terminalFocusRequest} />
        <UsageOverlay config={config} onUpdateConfig={updateConfig} />
      </main>
    </div>
  );
}
