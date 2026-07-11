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

export function removeSessionState(state, sessionId) {
  const index = state.sessions.findIndex((session) => session.id === sessionId);
  const sessions = state.sessions.filter((session) => session.id !== sessionId);

  if (state.selectedSessionId !== sessionId) {
    return { ...state, sessions };
  }

  const nextSelected = sessions[index]?.id || sessions[index - 1]?.id || null;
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
