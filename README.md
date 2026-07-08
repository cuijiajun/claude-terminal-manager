# Claude Terminal Manager

Claude Terminal Manager 是一个 Windows 本地 Electron 桌面工具，用来集中管理多个 Claude Code `cmd.exe` 会话。它把常用项目、终端窗口和 Claude 用量查看放在一个工作台里，适合同时维护多个项目时快速切换。

## 功能

- 左侧保存常用项目，一键启动 Claude Code 会话。
- 新建临时窗口时选择工作目录，并自动执行默认启动命令。
- 右侧使用 xterm 显示真实 `cmd.exe` 终端。
- 点击常用项目或切换会话后，焦点自动回到右侧终端。
- 终端支持选区复制：
  - 有选区时 `Ctrl+C` 复制选中文本。
  - 无选区时 `Ctrl+C` 发送中断信号给 Claude/cmd。
  - 有选区时右键复制选中文本。
- `Ctrl+Enter` 在 Claude 中插入软换行，避免触发窗口关闭或提交。
- 右上角 Usage 浮层查看用量：
  - Today: `ccusage daily --since YYYYMMDD --json`
  - 5-hour block: `ccusage blocks --json`
  - Week: `ccusage weekly --json`
  - 可选 Claude 自定义 5h/week 命令
- 用量默认每 10 分钟自动刷新一次，也支持手动刷新。
- 支持打包为 Windows portable exe。

## 环境要求

- Windows
- Node.js 22 或兼容版本
- npm
- Claude Code CLI
- ccusage CLI
- Visual Studio Build Tools / Windows C++ 构建工具，用于 `node-pty`

检查命令：

```powershell
node --version
npm --version
claude --version
ccusage --version
```

## 安装

```powershell
npm install
```

如果 `node-pty` 安装或重建失败，先确认已安装 Visual Studio Build Tools 和 Windows SDK，然后重新执行：

```powershell
npm install
npm rebuild node-pty
```

## 开发启动

```powershell
npm run dev
```

这会同时启动 Vite renderer 和 Electron 主进程。

## 生产启动

```powershell
npm run build
npm start
```

## 打包 Windows exe

项目使用 `electron-builder` 生成 portable exe：

```powershell
npm run dist
```

输出目录：

```text
release/
```

主要产物：

```text
release/Claude Terminal Manager 0.1.0.exe
release/Claude Terminal Manager 0.1.0 win-unpacked.zip
```

打包脚本位于：

```text
scripts/package-windows.ps1
```

脚本会使用本地 `node_modules/electron/dist`，减少打包时访问 GitHub 下载 Electron 的概率。

Windows exe 图标来自项目根目录的 `claudelogo.svg`，运行窗口图标来自 `claudelogo.png`。

## 使用说明

### 新建临时窗口

点击左侧“新增临时窗口”，选择工作目录后，应用会自动执行默认启动命令。

默认命令来自配置项：

```json
{
  "defaultCommand": "claude --permission-mode=bypassPermissions"
}
```

### 保存常用项目

在左下角填写：

- 项目名称
- 工作目录
- 启动命令

保存后可在“常用项目”列表中一键启动。

### 终端快捷键

- `Ctrl+C`
  - 有选区：复制选中文本。
  - 无选区：发送中断信号。
- 右键
  - 有选区：复制选中文本。
- `Ctrl+Enter`
  - 给 Claude 插入软换行。
- 普通 `Enter`
  - 保持终端默认行为。

## 配置文件

配置保存在 Electron `userData` 目录：

```text
%APPDATA%\claude-terminal-manager\config.json
```

常用字段：

```json
{
  "defaultShell": "cmd.exe",
  "defaultCommand": "claude --permission-mode=bypassPermissions",
  "usageRefreshSeconds": 600,
  "usageTimeoutMs": 20000,
  "projects": [],
  "claudeUsageCommands": {
    "fiveHour": "",
    "week": ""
  }
}
```

字段说明：

- `defaultShell`: 启动终端使用的 shell，默认 `cmd.exe`。
- `defaultCommand`: 新建窗口或项目默认执行的命令。
- `usageRefreshSeconds`: Usage 自动刷新间隔，默认 `600` 秒。
- `usageTimeoutMs`: 单条用量命令超时时间。
- `projects`: 常用项目列表。
- `claudeUsageCommands`: 额外 Claude 用量命令配置。

## 用量命令

内置命令：

```powershell
ccusage daily --since YYYYMMDD --json
ccusage blocks --json
ccusage weekly --json
```

如果右上角显示 Failed，先在普通 PowerShell 或 cmd 中单独执行这些命令，确认 CLI 能正常返回 JSON。

## 测试和验证

```powershell
npm test -- --run
npm run build
```

`vite build` 可能提示 chunk 大于 500 KB，这是体积提示，不影响启动。

## 项目结构

```text
src/
  main/        Electron 主进程、窗口、配置、会话和用量命令
  preload/     Renderer 安全桥接
  renderer/    React UI、xterm 终端、快捷键和剪贴板逻辑
  shared/      共享配置、日期、项目、会话和用量展示逻辑
scripts/
  package-windows.ps1
release/
  Windows 打包产物
```

## 发布

推荐流程：

```powershell
npm test -- --run
npm run build
npm run dist
git status
git add .
git commit -m "release: update claude terminal manager"
git push origin main
```

exe 和 zip 体积较大，不适合直接长期放在 Git 历史里。推荐上传到 GitHub Releases，例如：

```text
Claude Terminal Manager 0.1.0.exe
Claude Terminal Manager 0.1.0 win-unpacked.zip
```

## 常见故障

### Ctrl+Enter 关闭应用

当前版本在 Electron 主进程层拦截 `Ctrl+Enter`，并将它转为 Claude 软换行事件。如果仍然复现，先确认运行的是最新 `release/Claude Terminal Manager 0.1.0.exe`。

### 窗口空白

执行：

```powershell
npm run build
npm start
```

如果仍然空白，检查：

- `src/preload/preload.cjs` 是否存在。
- `src/main/main.js` 是否引用 `../preload/preload.cjs`。
- `vite.config.js` 是否设置 `base: "./"`。

### node-pty 启动失败

确认 Node.js 版本和依赖安装完整：

```powershell
npm install
npm rebuild node-pty
npm test -- --run
```

如果仍然失败，重新安装 Windows C++ 构建工具后再安装依赖。

### Usage 显示 Failed

在系统终端中执行：

```powershell
ccusage daily --since 20260701 --json
ccusage blocks --json
ccusage weekly --json
```

如果系统终端中不可用，先修复 `ccusage`。如果系统终端可用但应用内不可用，重启应用。

## 注意事项

- 不要提交 `%APPDATA%\claude-terminal-manager\config.json`，其中包含本机路径和个人项目配置。
- 不要提交 `node_modules/`、`dist/` 或调试日志。
- 修改终端、快捷键、用量逻辑后至少执行 `npm test -- --run` 和 `npm run build`。
