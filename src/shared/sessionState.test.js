import { describe, expect, it } from "vitest";
import { addSessionState, removeSessionState, selectSessionState } from "./sessionState.js";

describe("sessionState", () => {
  it("adds a session and selects it", () => {
    const state = addSessionState(
      { sessions: [], selectedSessionId: null },
      { id: "s1", title: "App", cwd: "E:\\app", command: "claude" }
    );

    expect(state.selectedSessionId).toBe("s1");
    expect(state.sessions).toEqual([
      expect.objectContaining({
        id: "s1",
        title: "App",
        cwd: "E:\\app",
        command: "claude",
        status: "running"
      })
    ]);
  });

  it("selects an existing session", () => {
    const state = selectSessionState(
      {
        sessions: [{ id: "s1" }, { id: "s2" }],
        selectedSessionId: "s1"
      },
      "s2"
    );

    expect(state.selectedSessionId).toBe("s2");
  });

  it("chooses a neighboring session when the selected session is removed", () => {
    const state = removeSessionState(
      {
        sessions: [{ id: "s1" }, { id: "s2" }, { id: "s3" }],
        selectedSessionId: "s2"
      },
      "s2"
    );

    expect(state.sessions.map((session) => session.id)).toEqual(["s1", "s3"]);
    expect(state.selectedSessionId).toBe("s3");
  });
});
