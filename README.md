# Claude Terminal Manager

Claude Terminal Manager 是一个 Tauri 本地桌面工具，用来集中管理多个 Claude Code 终端会话。左侧保存常用项目，右侧显示终端窗口，右上角显示 `ccusage` / Claude 用量。

项目当前只保留 Tauri 小包版。

## 界面截图

![Claude Terminal Manager 界面截图](./界面截图.png)

## 功能

- 多项目 / 多终端会话管理。
- 左侧会话列表支持重命名、打开文件夹和关闭前确认。
- 常用项目保存和一键启动，项目入口和“添加项目”表单固定在左侧底部。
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
- 用量刷新频率支持 1 / 5 / 10 / 20 / 30 分钟下拉选择，默认每 10 分钟刷新一次。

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

## 开发启动

```powershell
npm run dev
```

## 打包

```powershell
npm run tauri:build
```

Windows 产物：

```text
src-tauri/target/release/claude-terminal-manager.exe
src-tauri/target/release/bundle/nsis/Claude Terminal Manager_0.1.2_x64-setup.exe
```

当前 Windows release 体积参考：

```text
claude-terminal-manager.exe                    约 9.30 MB
Claude Terminal Manager_0.1.2_x64-setup.exe   约 2.12 MB
Claude Terminal Manager_0.1.2_x64-portable.zip 约 2.84 MB
```

Tauri 不内置 Chromium。Windows 使用系统 WebView2，macOS 使用系统 WebKit，所以安装包可以控制在几 MB 到十几 MB。

## 下载选择

推荐优先使用绿色版：

```text
Claude.Terminal.Manager_0.1.2_x64-portable.exe
```

直接运行即可，不需要安装。

如果需要开始菜单、卸载入口等安装器能力，再使用：

```text
Claude.Terminal.Manager_0.1.2_x64-setup.exe
```

当前绿色版无需安装，但配置仍保存在系统应用配置目录，不会写在 exe 同目录。

## 使用说明

### 新建临时窗口

点击左侧“新增临时窗口”，选择工作目录后，应用会自动执行默认启动命令。

默认命令来自配置：

```json
{
  "defaultCommand": "claude --permission-mode=bypassPermissions -c"
}
```

### 保存常用项目

在左下角“添加项目”区域填写：

- 项目名称
- 工作目录
- 启动命令

保存后可以在“常用项目”列表里一键启动。

### 重命名会话

在左侧“Claude 会话”列表中点击会话右侧的铅笔图标即可重命名：

- `Enter`: 保存。
- 失焦：保存。
- `Esc`: 取消。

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

配置保存在系统应用配置目录下的：

```text
config.json
```

常用字段：

```json
{
  "defaultShell": "cmd.exe",
  "defaultCommand": "claude --permission-mode=bypassPermissions -c",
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

前端测试：

```powershell
npm test -- --run
npm run build
```

Tauri 后端测试：

```powershell
cd src-tauri
cargo test
```

完整打包验证：

```powershell
npm run tauri:build
```

## 项目结构

```text
src/
  renderer/    React UI、xterm 终端、Tauri API 适配
  shared/      共享展示和状态逻辑
src-tauri/
  src/         Tauri / Rust 后端、PTY、配置、用量命令
  icons/       Tauri 图标集
  capabilities/Tauri 权限配置
```

## 发布建议

```powershell
npm test -- --run
cd src-tauri
cargo test
cd ..
npm run tauri:build
git status
git add .
git commit -m "chore: keep tauri-only app"
git push origin main
```

推荐上传到 GitHub Releases 的文件：

```text
Claude.Terminal.Manager_0.1.2_x64-portable.exe
Claude.Terminal.Manager_0.1.2_x64-portable.zip
Claude.Terminal.Manager_0.1.2_x64-setup.exe
```

## 常见问题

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
