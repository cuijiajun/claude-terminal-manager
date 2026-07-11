import { describe, expect, it } from "vitest";
import {
  addSessionState,
  getInitialSelectedSessionId,
  markSessionExitedState,
  mergeLoadedSessionState,
  removeSessionState,
  renameSessionState,
  selectSessionState
} from "./sessionState.js";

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

  it("does not auto-select an exited session after removal", () => {
    const state = removeSessionState(
      {
        sessions: [
          { id: "s1", status: "exited" },
          { id: "s2", status: "running" },
          { id: "s3", status: "exited" }
        ],
        selectedSessionId: "s2"
      },
      "s2"
    );

    expect(state.sessions.map((session) => session.id)).toEqual(["s1", "s3"]);
    expect(state.selectedSessionId).toBeNull();
  });

  it("prefers a running session for initial selection", () => {
    expect(
      getInitialSelectedSessionId([
        { id: "s1", status: "exited" },
        { id: "s2", status: "running" },
        { id: "s3", status: "exited" }
      ])
    ).toBe("s2");
  });

  it("leaves initial selection empty when only history records exist", () => {
    expect(getInitialSelectedSessionId([{ id: "s1", status: "exited" }])).toBeNull();
  });

  it("renames an existing session without changing selection", () => {
    const state = renameSessionState(
      {
        sessions: [{ id: "s1", title: "Old" }, { id: "s2", title: "Other" }],
        selectedSessionId: "s1"
      },
      "s1",
      "New"
    );

    expect(state.sessions[0].title).toBe("New");
    expect(state.sessions[1].title).toBe("Other");
    expect(state.selectedSessionId).toBe("s1");
  });

  it("marks a session exited without removing the left-side record", () => {
    const state = markSessionExitedState(
      {
        sessions: [{ id: "s1", status: "running" }, { id: "s2", status: "running" }],
        selectedSessionId: "s1"
      },
      "s1"
    );

    expect(state.sessions).toEqual([{ id: "s1", status: "exited" }, { id: "s2", status: "running" }]);
    expect(state.selectedSessionId).toBe("s1");
  });

  it("keeps a session created before the initial load finishes", () => {
    const state = mergeLoadedSessionState(
      {
        sessions: [{ id: "new", title: "New", status: "running" }],
        selectedSessionId: "new"
      },
      [{ id: "old", title: "Old", status: "exited" }]
    );

    expect(state.sessions.map((session) => session.id)).toEqual(["old", "new"]);
    expect(state.selectedSessionId).toBe("new");
  });
});
