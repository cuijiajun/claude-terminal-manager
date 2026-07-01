import nodePty from "node-pty";
import { createId } from "../shared/defaults.js";

function createEmitter() {
  const listeners = new Set();

  return {
    emit(event) {
      listeners.forEach((listener) => listener(event));
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
}

export function createSessionManager({ pty = nodePty, shell = "cmd.exe" } = {}) {
  const sessions = new Map();
  const output = createEmitter();
  const exit = createEmitter();

  function createSession({ title, cwd, command }) {
    const id = createId("session");
    const now = new Date().toISOString();
    const child = pty.spawn(shell, [], {
      name: "xterm-256color",
      cols: 100,
      rows: 30,
      cwd,
      env: process.env
    });

    const session = {
      id,
      title: title || cwd,
      cwd,
      command,
      status: "running",
      createdAt: now,
      lastActivityAt: now
    };

    child.onData((data) => {
      session.lastActivityAt = new Date().toISOString();
      output.emit({ sessionId: id, data });
    });

    child.onExit((event) => {
      session.status = "exited";
      exit.emit({ sessionId: id, event });
    });

    sessions.set(id, { session, child });
    if (command?.trim()) {
      child.write(`${command.trim()}\r`);
    }

    return { ...session };
  }

  function listSessions() {
    return [...sessions.values()].map(({ session }) => ({ ...session }));
  }

  function write(sessionId, data) {
    sessions.get(sessionId)?.child.write(data);
  }

  function resize(sessionId, cols, rows) {
    const child = sessions.get(sessionId)?.child;
    if (child && Number.isFinite(cols) && Number.isFinite(rows)) {
      child.resize(cols, rows);
    }
  }

  function close(sessionId) {
    const entry = sessions.get(sessionId);
    if (!entry) {
      return false;
    }

    entry.child.kill();
    sessions.delete(sessionId);
    return true;
  }

  function closeAll() {
    for (const sessionId of sessions.keys()) {
      close(sessionId);
    }
  }

  return {
    createSession,
    listSessions,
    write,
    resize,
    close,
    closeAll,
    onData: output.subscribe,
    onExit: exit.subscribe
  };
}
