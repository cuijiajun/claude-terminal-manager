import { FolderOpen, FolderPlus, Pencil, Play, Plus, RefreshCw, Save, Settings, Trash2, X } from "lucide-react";
import { useRef, useState } from "react";
import { DEFAULT_CONFIG } from "../../shared/defaults.js";
import { terminalApi } from "../terminalApi.js";

function getDirectoryName(cwd) {
  return cwd.split(/[\\/]/).filter(Boolean).at(-1) || cwd;
}

function shouldAutofillProjectName(value) {
  return !value.name || value.name === getDirectoryName(value.cwd);
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

function getFloatingConfirmStyle(position) {
  const viewportWidth = typeof window === "undefined" ? 0 : window.innerWidth;
  const viewportHeight = typeof window === "undefined" ? 0 : window.innerHeight;
  const panelWidth = 278;
  const panelHeight = 124;
  const margin = 12;

  return {
    left: `${clamp(position.x - panelWidth / 2, margin, viewportWidth - panelWidth - margin)}px`,
    top: `${clamp(position.y + 8, margin, viewportHeight - panelHeight - margin)}px`
  };
}

export default function Sidebar({
  config,
  sessions,
  selectedSessionId,
  onSelectSession,
  onCloseSession,
  onRenameSession,
  onOpenSessionDirectory,
  onCreateTemporarySession,
  onCreateSession,
  onAddProject,
  onRemoveProject,
  onReloadConfig,
  onUpdateConfig
}) {
  const [draft, setDraft] = useState({ name: "", cwd: "", command: "" });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsDraft, setSettingsDraft] = useState(null);
  const [renamingSession, setRenamingSession] = useState(null);
  const [pendingCloseSession, setPendingCloseSession] = useState(null);
  const [pendingRemoveProject, setPendingRemoveProject] = useState(null);
  const renameCommittedRef = useRef(false);
  const renameCancelledRef = useRef(false);
  const projects = config?.projects || [];
  const defaultCommand = config?.defaultCommand || DEFAULT_CONFIG.defaultCommand;

  async function chooseProjectDirectory() {
    const cwd = await terminalApi.pickDirectory();
    if (cwd) {
      setDraft((value) => ({ ...value, cwd, name: shouldAutofillProjectName(value) ? getDirectoryName(cwd) : value.name }));
    }
  }

  function updateProjectDirectory(cwd) {
    setDraft((value) => ({ ...value, cwd, name: shouldAutofillProjectName(value) ? getDirectoryName(cwd) : value.name }));
  }

  async function submitProject(event) {
    event.preventDefault();
    await onAddProject({ ...draft, command: draft.command || defaultCommand });
    setDraft({ name: "", cwd: "", command: "" });
  }

  function openSettings() {
    setSettingsDraft({
      defaultCommand,
      usageRefreshSeconds: config?.usageRefreshSeconds || 600,
      fiveHour: config?.claudeUsageCommands?.fiveHour || "",
      week: config?.claudeUsageCommands?.week || ""
    });
    setSettingsOpen((value) => !value);
  }

  async function submitSettings(event) {
    event.preventDefault();
    await onUpdateConfig({
      defaultCommand: settingsDraft.defaultCommand,
      usageRefreshSeconds: Number(settingsDraft.usageRefreshSeconds),
      claudeUsageCommands: {
        fiveHour: settingsDraft.fiveHour,
        week: settingsDraft.week
      }
    });
    setSettingsOpen(false);
  }

  function selectSessionFromKeyboard(event, sessionId) {
    if (event.target !== event.currentTarget) {
      return;
    }

    if (event.key !== "Enter" && event.key !== " ") {
      return;
    }

    event.preventDefault();
    onSelectSession(sessionId);
  }

  function startRenameSession(event, session) {
    event.stopPropagation();
    renameCommittedRef.current = false;
    renameCancelledRef.current = false;
    setRenamingSession({ id: session.id, title: session.title });
  }

  async function finishRenameSession(session, title) {
    if (renameCancelledRef.current || renameCommittedRef.current) {
      return;
    }

    const nextTitle = title.trim();
    if (!nextTitle || nextTitle === session.title) {
      setRenamingSession(null);
      return;
    }

    renameCommittedRef.current = true;
    try {
      await onRenameSession(session.id, nextTitle);
      setRenamingSession(null);
    } catch {
      renameCommittedRef.current = false;
    }
  }

  async function submitRenameSession(event, session) {
    event.preventDefault();
    event.stopPropagation();
    await finishRenameSession(session, renamingSession?.title || "");
  }

  function cancelRenameSession(event) {
    event.preventDefault();
    event.stopPropagation();
    renameCancelledRef.current = true;
    setRenamingSession(null);
  }

  function confirmCloseSession(event, session) {
    event.preventDefault();
    event.stopPropagation();
    setPendingCloseSession({
      session,
      position: {
        x: event.clientX,
        y: event.clientY
      }
    });
  }

  async function closePendingSession() {
    if (!pendingCloseSession) {
      return;
    }

    const sessionId = pendingCloseSession.session.id;
    setPendingCloseSession(null);
    await onCloseSession(sessionId);
  }

  function openSessionDirectory(event, session) {
    event.preventDefault();
    event.stopPropagation();
    onOpenSessionDirectory(session.cwd);
  }

  function confirmRemoveProject(project) {
    setPendingRemoveProject(project);
  }

  async function removePendingProject() {
    if (!pendingRemoveProject) {
      return;
    }

    const projectId = pendingRemoveProject.id;
    setPendingRemoveProject(null);
    await onRemoveProject(projectId);
  }

  return (
    <aside className="sidebar">
      <div className="brandBlock">
        <div className="brandMark">CT</div>
        <div>
          <div className="brandName">Claude Terminal</div>
          <div className="brandSub">多项目控制台</div>
        </div>
      </div>

      <div className="sidebarActions">
        <button className="primaryAction" onClick={onCreateTemporarySession}>
          <Plus size={16} />
          新增临时窗口
        </button>
        <button className="iconButton" onClick={onReloadConfig} title="刷新配置">
          <RefreshCw size={16} />
        </button>
        <button className="iconButton" onClick={openSettings} title="设置">
          <Settings size={16} />
        </button>
      </div>

      {settingsOpen && settingsDraft ? (
        <form className="settingsPanel" onSubmit={submitSettings}>
          <label>
            <span>默认启动命令</span>
            <input
              value={settingsDraft.defaultCommand}
              onChange={(event) => setSettingsDraft((value) => ({ ...value, defaultCommand: event.target.value }))}
            />
          </label>
          <label>
            <span>刷新间隔秒</span>
            <input
              type="number"
              min="10"
              value={settingsDraft.usageRefreshSeconds}
              onChange={(event) =>
                setSettingsDraft((value) => ({ ...value, usageRefreshSeconds: event.target.value }))
              }
            />
          </label>
          <label>
            <span>Claude 5h 用量命令</span>
            <input
              value={settingsDraft.fiveHour}
              onChange={(event) => setSettingsDraft((value) => ({ ...value, fiveHour: event.target.value }))}
            />
          </label>
          <label>
            <span>Claude week 用量命令</span>
            <input
              value={settingsDraft.week}
              onChange={(event) => setSettingsDraft((value) => ({ ...value, week: event.target.value }))}
            />
          </label>
          <button className="secondaryAction" type="submit">
            <Save size={15} />
            保存设置
          </button>
        </form>
      ) : null}

      <section className="sideSection">
        <div className="sectionTitle">Claude 会话</div>
        <div className="sessionList">
          {sessions.length === 0 ? <div className="emptyState">还没有打开的窗口</div> : null}
          {sessions.map((session) => {
            const isRenaming = renamingSession?.id === session.id;

            return (
              <div
                key={session.id}
                className={`sessionItem ${session.id === selectedSessionId ? "active" : ""}`}
                onClick={() => {
                  if (!isRenaming) {
                    onSelectSession(session.id);
                  }
                }}
                onKeyDown={(event) => {
                  if (!isRenaming) {
                    selectSessionFromKeyboard(event, session.id);
                  }
                }}
                role="button"
                tabIndex={isRenaming ? -1 : 0}
              >
                <span className={`statusDot ${session.status}`} />
                <span className="sessionMeta">
                  {isRenaming ? (
                    <form
                      className="sessionRenameForm"
                      onClick={(event) => event.stopPropagation()}
                      onSubmit={(event) => submitRenameSession(event, session)}
                    >
                      <input
                        autoFocus
                        className="sessionRenameInput"
                        value={renamingSession.title}
                        onBlur={(event) => finishRenameSession(session, event.target.value)}
                        onChange={(event) =>
                          setRenamingSession((value) => (value ? { ...value, title: event.target.value } : value))
                        }
                        onKeyDown={(event) => {
                          if (event.key === "Escape") {
                            cancelRenameSession(event);
                          }
                        }}
                      />
                    </form>
                  ) : (
                    <span className="sessionTitle">{session.title}</span>
                  )}
                  <span className="sessionPath">{session.cwd}</span>
                </span>
                <button
                  className="sessionTool"
                  type="button"
                  onClick={(event) => startRenameSession(event, session)}
                  title="重命名会话"
                >
                  <Pencil size={13} />
                </button>
                <button
                  className="sessionTool"
                  type="button"
                  onClick={(event) => openSessionDirectory(event, session)}
                  title="打开文件夹"
                >
                  <FolderOpen size={13} />
                </button>
                <button
                  className="sessionTool"
                  type="button"
                  onClick={(event) => confirmCloseSession(event, session)}
                  title="删除会话"
                >
                  <X size={14} />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <div className="sidebarSpacer" aria-hidden="true" />

      {pendingCloseSession ? (
        <div
          className="closeConfirmPanel floatingConfirmPanel"
          role="dialog"
          aria-label="删除会话确认"
          style={getFloatingConfirmStyle(pendingCloseSession.position)}
        >
          <div className="closeConfirmText">
            <strong>删除会话？</strong>
            <span>{pendingCloseSession.session.title}</span>
          </div>
          <div className="closeConfirmActions">
            <button className="closeConfirmCancel" type="button" onClick={() => setPendingCloseSession(null)}>
              取消
            </button>
            <button className="closeConfirmDanger" type="button" onClick={closePendingSession}>
              确认删除
            </button>
          </div>
        </div>
      ) : null}

      {pendingRemoveProject ? (
        <div className="removeConfirmPanel" role="dialog" aria-label="删除常用项目确认">
          <div className="closeConfirmText">
            <strong>删除常用项目？</strong>
            <span>{pendingRemoveProject.name}</span>
          </div>
          <div className="closeConfirmActions">
            <button className="closeConfirmCancel" type="button" onClick={() => setPendingRemoveProject(null)}>
              取消
            </button>
            <button className="closeConfirmDanger" type="button" onClick={removePendingProject}>
              确认删除
            </button>
          </div>
        </div>
      ) : null}

      <section className="sideSection projectsSection">
        <div className="sectionTitle">常用项目</div>
        <div className="projectList">
          {projects.map((project) => (
            <div className="projectItem" key={project.id}>
              <button
                className="projectLaunch"
                onClick={() =>
                  onCreateSession({
                    title: project.name,
                    cwd: project.cwd,
                    command: project.command
                  })
                }
              >
                <Play size={14} />
                <span>
                  <strong>{project.name}</strong>
                  <small>{project.cwd}</small>
                </span>
              </button>
              <button className="iconButton subtle" onClick={() => confirmRemoveProject(project)} title="删除项目">
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>

        <div className="sectionTitle projectFormTitle">添加项目</div>
        <form className="projectForm" onSubmit={submitProject}>
          <input
            value={draft.name}
            onChange={(event) => setDraft((value) => ({ ...value, name: event.target.value }))}
            placeholder="项目名称"
          />
          <div className="pathInputRow">
            <input
              value={draft.cwd}
              onChange={(event) => updateProjectDirectory(event.target.value)}
              placeholder="工作目录"
            />
            <button type="button" className="iconButton" onClick={chooseProjectDirectory} title="选择目录">
              <FolderPlus size={15} />
            </button>
          </div>
          <input
            value={draft.command}
            onChange={(event) => setDraft((value) => ({ ...value, command: event.target.value }))}
            placeholder={`启动命令，默认 ${defaultCommand}`}
          />
          <button className="secondaryAction" type="submit">
            保存项目
          </button>
        </form>
      </section>
    </aside>
  );
}
