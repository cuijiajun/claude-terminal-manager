import { FolderPlus, Play, Plus, RefreshCw, Save, Settings, Trash2, X } from "lucide-react";
import { useState } from "react";
import { terminalApi } from "../terminalApi.js";

export default function Sidebar({
  config,
  sessions,
  selectedSessionId,
  onSelectSession,
  onCloseSession,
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
  const projects = config?.projects || [];
  const defaultCommand = config?.defaultCommand || "claude";

  async function chooseProjectDirectory() {
    const cwd = await terminalApi.pickDirectory();
    if (cwd) {
      setDraft((value) => ({ ...value, cwd, name: value.name || cwd.split(/[\\/]/).filter(Boolean).at(-1) || cwd }));
    }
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
          {sessions.map((session) => (
            <button
              key={session.id}
              className={`sessionItem ${session.id === selectedSessionId ? "active" : ""}`}
              onClick={() => onSelectSession(session.id)}
            >
              <span className={`statusDot ${session.status}`} />
              <span className="sessionMeta">
                <span className="sessionTitle">{session.title}</span>
                <span className="sessionPath">{session.cwd}</span>
              </span>
              <span
                className="closeSession"
                onClick={(event) => {
                  event.stopPropagation();
                  onCloseSession(session.id);
                }}
                title="关闭会话"
              >
                <X size={14} />
              </span>
            </button>
          ))}
        </div>
      </section>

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
              <button className="iconButton subtle" onClick={() => onRemoveProject(project.id)} title="删除项目">
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>

        <form className="projectForm" onSubmit={submitProject}>
          <input
            value={draft.name}
            onChange={(event) => setDraft((value) => ({ ...value, name: event.target.value }))}
            placeholder="项目名称"
          />
          <div className="pathInputRow">
            <input
              value={draft.cwd}
              onChange={(event) => setDraft((value) => ({ ...value, cwd: event.target.value }))}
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
