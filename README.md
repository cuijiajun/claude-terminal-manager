# Claude Terminal Manager

Claude Terminal Manager 是一个本地桌面工具，用来集中管理多个 Claude Code 终端会话。左侧保存常用项目，右侧显示终端窗口，右上角显示 `ccusage` / Claude 用量。

当前推荐使用 **Tauri 小包版**。Electron 版本仍保留在仓库中，方便回退和对比。

## 功能

- 多项目 / 多终端会话管理。
- 常用项目保存和一键启动。
- 新建窗口后自动执行默认启动命令。
- 右侧使用 xterm 渲染真实 PTY 终端。
- 支持 Windows / macOS 的 Tauri 技术路线。
- 终端支持选区复制、右键复制、`Ctrl+C` 中断。
- `Ctrl+Enter` 给 Claude 插入软换行。
- 右上角 Usage 浮层：
  - Today: `ccusage daily --since YYYYMMDD --json`
  - 5-hour block: `ccusage blocks --json`
  - Week: `ccusage weekly --json`
  - 可配置额外 Claude 5h / week 命令
- 用量默认每 10 分钟刷新一次。

## 环境要求

- Node.js 22 或兼容版本
- npm
- Rust / Cargo
- Tauri 系统依赖
- Claude Code CLI
- ccusage CLI

Windows 需要 WebView2 Runtime。现代 Windows 通常已内置。

检查命令：

```powershell
node --version
npm --version
rustc --version
cargo --version
claude --version
ccusage --version
```

## 安装依赖

```powershell
npm install
```

## Tauri 小包版

开发启动：

```powershell
npm run tauri:dev
```

打包：

```powershell
npm run tauri:build
```

Windows 产物：

```text
src-tauri/target/release/claude-terminal-manager.exe
src-tauri/target/release/bundle/nsis/Claude Terminal Manager_0.1.0_x64-setup.exe
```

当前 Windows release 体积参考：

```text
claude-terminal-manager.exe                    约 9.24 MB
Claude Terminal Manager_0.1.0_x64-setup.exe   约 2.10 MB
```

Tauri 版不内置 Chromium，因此包体积比 Electron 版小很多。Windows 使用系统 WebView2，macOS 使用系统 WebKit。

## Electron 旧版

Electron 版本仍可运行：

```powershell
npm run dev
npm run build
npm start
```

Electron 打包：

```powershell
npm run dist
```

Electron portable exe 会非常大，因为包含 Electron / Chromium 运行时。当前不推荐作为发布包。

## 使用说明

### 新建临时窗口

点击左侧“新增临时窗口”，选择工作目录后，应用会自动执行默认启动命令。

默认命令来自配置：

```json
{
  "defaultCommand": "claude"
}
```

### 保存常用项目

在左下角填写：

- 项目名称
- 工作目录
- 启动命令

保存后可以在“常用项目”列表里一键启动。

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

Tauri 版配置保存在系统应用配置目录下的：

```text
config.json
```

常用字段：

```json
{
  "defaultShell": "cmd.exe",
  "defaultCommand": "claude",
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

- `defaultShell`: 启动终端使用的 shell。Windows 默认 `cmd.exe`，macOS 默认读取 `SHELL` 或使用 `/bin/zsh`。
- `defaultCommand`: 新建窗口或项目默认执行的命令。
- `usageRefreshSeconds`: Usage 自动刷新间隔，默认 `600` 秒。
- `usageTimeoutMs`: 单条用量命令超时时间。
- `projects`: 常用项目列表。
- `claudeUsageCommands`: 额外 Claude 用量命令配置。

## 测试和验证

前端 / Electron 旧逻辑测试：

```powershell
npm test -- --run
npm run build
```

Tauri 后端测试：

```powershell
cd src-tauri
cargo test
```

完整 Tauri 打包验证：

```powershell
npm run tauri:build
```

## 项目结构

```text
src/
  main/        Electron 旧版主进程
  preload/     Electron 旧版安全桥接
  renderer/    React UI、xterm 终端、运行时适配层
  shared/      共享展示和状态逻辑
src-tauri/
  src/         Tauri / Rust 后端、PTY、配置、用量命令
  icons/       Tauri 图标集
  capabilities/Tauri 权限配置
scripts/
  package-windows.ps1
```

## 发布建议

优先发布 Tauri 小包版：

```powershell
npm test -- --run
cd src-tauri
cargo test
cd ..
npm run tauri:build
git status
git add .
git commit -m "feat: add tauri small package build"
git push origin main
```

推荐上传到 GitHub Releases 的文件：

```text
src-tauri/target/release/bundle/nsis/Claude Terminal Manager_0.1.0_x64-setup.exe
```

## 常见问题

### 包为什么比 Electron 小很多？

Tauri 不打包 Chromium。Windows 依赖系统 WebView2，macOS 依赖系统 WebKit，所以安装包可以控制在几 MB 到十几 MB。

### Usage 显示 Failed

先在系统终端里执行：

```powershell
ccusage daily --since 20260701 --json
ccusage blocks --json
ccusage weekly --json
```

如果系统终端里也不可用，先修复 `ccusage`。

### macOS 怎么打包？

在 macOS 上安装 Rust、Node.js 和 Tauri 依赖后执行：

```bash
npm install
npm run tauri:build
```

macOS 会生成对应的 `.app` / `.dmg` 产物。
