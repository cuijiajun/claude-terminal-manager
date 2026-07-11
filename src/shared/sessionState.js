export function addSessionState(state, session) {
  const now = session.createdAt || new Date().toISOString();
  const nextSession = {
    status: "running",
    createdAt: now,
    lastActivityAt: now,
    ...session
  };

  return {
    sessions: [...state.sessions, nextSession],
    selectedSessionId: nextSession.id
  };
}

export function selectSessionState(state, sessionId) {
  if (!state.sessions.some((session) => session.id === sessionId)) {
    return state;
  }

  return {
    ...state,
    selectedSessionId: sessionId
  };
}

export function getInitialSelectedSessionId(sessions) {
  for (let index = sessions.length - 1; index >= 0; index -= 1) {
    if (isInteractiveSession(sessions[index])) {
      return sessions[index].id;
    }
  }

  return null;
}

export function mergeLoadedSessionState(state, loadedSessions) {
  const sessions = [...loadedSessions];
  const seen = new Set(loadedSessions.map((session) => session.id));

  for (const session of state.sessions) {
    if (!seen.has(session.id)) {
      sessions.push(session);
    }
  }

  const selectedSessionId = state.selectedSessionId && sessions.some((session) => session.id === state.selectedSessionId)
    ? state.selectedSessionId
    : getInitialSelectedSessionId(sessions);

  return {
    sessions,
    selectedSessionId
  };
}

export function removeSessionState(state, sessionId) {
  const index = state.sessions.findIndex((session) => session.id === sessionId);
  const sessions = state.sessions.filter((session) => session.id !== sessionId);

  if (state.selectedSessionId !== sessionId) {
    return { ...state, sessions };
  }

  const nextSelected = findNeighborInteractiveSessionId(sessions, index);
  return {
    sessions,
    selectedSessionId: nextSelected
  };
}

export function markSessionExitedState(state, sessionId) {
  if (!state.sessions.some((session) => session.id === sessionId)) {
    return state;
  }

  return {
    ...state,
    sessions: state.sessions.map((session) => (session.id === sessionId ? { ...session, status: "exited" } : session))
  };
}

function findNeighborInteractiveSessionId(sessions, index) {
  for (let next = index; next < sessions.length; next += 1) {
    if (isInteractiveSession(sessions[next])) {
      return sessions[next].id;
    }
  }

  for (let previous = index - 1; previous >= 0; previous -= 1) {
    if (isInteractiveSession(sessions[previous])) {
      return sessions[previous].id;
    }
  }

  return null;
}

function isInteractiveSession(session) {
  return session?.status !== "exited";
}

export function renameSessionState(state, sessionId, title) {
  const nextTitle = title?.trim();
  if (!nextTitle) {
    return state;
  }

  if (!state.sessions.some((session) => session.id === sessionId)) {
    return state;
  }

  return {
    ...state,
    sessions: state.sessions.map((session) =>
      session.id === sessionId ? { ...session, title: nextTitle } : session
    )
  };
}
