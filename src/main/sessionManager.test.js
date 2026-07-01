import { describe, expect, it } from "vitest";
import { createSessionManager } from "./sessionManager.js";

function createFakePty() {
  const processes = [];
  return {
    processes,
    spawn(shell, args, options) {
      const listeners = { data: [], exit: [] };
      const process = {
        shell,
        args,
        options,
        writes: [],
        resizedTo: null,
        killed: false,
        write(data) {
          this.writes.push(data);
        },
        resize(cols, rows) {
          this.resizedTo = { cols, rows };
        },
        kill() {
          this.killed = true;
        },
        onData(callback) {
          listeners.data.push(callback);
          return { dispose: () => {} };
        },
        onExit(callback) {
          listeners.exit.push(callback);
          return { dispose: () => {} };
        },
        emitData(data) {
          listeners.data.forEach((callback) => callback(data));
        }
      };
      processes.push(process);
      return process;
    }
  };
}

describe("createSessionManager", () => {
  it("spawns cmd in the cwd and writes the startup command", () => {
    const fakePty = createFakePty();
    const manager = createSessionManager({ pty: fakePty, shell: "cmd.exe" });

    const session = manager.createSession({
      title: "Work App",
      cwd: "E:\\work",
      command: "claude"
    });

    expect(session).toMatchObject({
      title: "Work App",
      cwd: "E:\\work",
      command: "claude",
      status: "running"
    });
    expect(fakePty.processes[0].shell).toBe("cmd.exe");
    expect(fakePty.processes[0].options.cwd).toBe("E:\\work");
    expect(fakePty.processes[0].writes).toEqual(["claude\r"]);
  });

  it("writes, resizes, closes, and forwards output for a session", () => {
    const fakePty = createFakePty();
    const manager = createSessionManager({ pty: fakePty, shell: "cmd.exe" });
    const session = manager.createSession({ title: "One", cwd: "E:\\one", command: "claude" });
    const chunks = [];

    manager.onData((event) => chunks.push(event));
    fakePty.processes[0].emitData("hello");
    manager.write(session.id, "input");
    manager.resize(session.id, 100, 30);
    manager.close(session.id);

    expect(chunks).toEqual([{ sessionId: session.id, data: "hello" }]);
    expect(fakePty.processes[0].writes).toContain("input");
    expect(fakePty.processes[0].resizedTo).toEqual({ cols: 100, rows: 30 });
    expect(fakePty.processes[0].killed).toBe(true);
  });
});
