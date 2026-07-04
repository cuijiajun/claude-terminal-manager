# Claude Terminal Manager

一个本地 Electron 桌面工具，用来管理多个 Claude Code `cmd` 会话。左侧管理会话和常用项目，右侧显示终端窗口，右上角显示 `ccusage` 用量浮层。

## 功能

- 多个 Claude Code `cmd.exe` 会话集中管理
- 常用项目保存和一键启动
- 新建窗口后自动执行配置的启动命令
- 右上角实时查看用量：
  - Today: `ccusage daily --since YYYYMMDD --json`
  - 5-hour block: `ccusage blocks --json`
  - Week: `ccusage weekly --json`
- 用量自动刷新间隔默认 10 分钟
- 支持手动刷新用量和配置

## 环境要求

- Windows
- Node.js 22 或兼容版本
- npm
- Claude Code CLI
- ccusage CLI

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

如果 `node-pty` 安装失败，通常是本机缺少 Windows C++ 构建工具。先安装 Visual Studio Build Tools，再重新执行 `npm install`。

## 启动

开发模式：

```powershell
npm run dev
```

生产模式：

```powershell
npm run build
npm start
```

当前项目没有打包安装器，`npm start` 会直接启动 Electron 应用。

## 测试和构建

```powershell
npm test -- --run
npm run build
```

`vite build` 可能提示 chunk 大于 500 KB，这是体积提示，不影响启动。

## 打包为 Windows exe

推荐使用 `electron-builder` 生成 Windows 安装包。

### 1. 安装打包工具

如果项目里还没有安装 `electron-builder`，先执行：

```powershell
npm install -D electron-builder
```

### 2. 配置 package.json

在 `package.json` 中增加 `dist` 脚本：

```json
{
  "scripts": {
    "dist": "npm run build && electron-builder --win --x64"
  }
}
```

同时在 `package.json` 顶层增加 `build` 配置：

```json
{
  "build": {
    "appId": "com.cuijiajun.claude-terminal-manager",
    "productName": "Claude Terminal Manager",
    "directories": {
      "output": "release"
    },
    "files": [
      "dist/**/*",
      "src/main/**/*",
      "src/preload/**/*",
      "src/shared/**/*",
      "package.json"
    ],
    "win": {
      "target": "nsis"
    },
    "nsis": {
      "oneClick": false,
      "allowToChangeInstallationDirectory": true
    }
  }
}
```

注意：上面是需要合并进现有 `package.json` 的字段，不要把整个文件替换成示例。

### 3. 执行打包

```powershell
npm run dist
```

打包成功后，安装包会输出到：

```text
release/
```

常见文件名类似：

```text
Claude Terminal Manager Setup 0.1.0.exe
```

### 4. node-pty 打包问题

本项目使用 `node-pty`，这是原生依赖。如果打包后的 exe 能打开但终端窗口不能启动，先重新构建原生依赖：

```powershell
npm rebuild node-pty
npm run dist
```

如果仍然失败，确认本机已安装 Visual Studio Build Tools 和 Windows C++ 构建工具。

## 配置文件

配置保存在 Electron 的 userData 目录：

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

说明：

- `defaultShell`: 启动终端使用的 shell，默认 `cmd.exe`
- `defaultCommand`: 新建窗口或项目默认执行的命令
- `usageRefreshSeconds`: 右上角用量自动刷新间隔，默认 `600` 秒
- `usageTimeoutMs`: 单条用量命令超时时间
- `projects`: 左侧常用项目列表
- `claudeUsageCommands`: 保留给额外 Claude 用量命令，默认不启用

## 常用操作

### 新建临时窗口

点击左侧“新增临时窗口”，选择工作目录后会自动执行 `defaultCommand`。

### 保存常用项目

在左下角填写：

- 项目名称
- 工作目录
- 启动命令

保存后可以在“常用项目”中一键启动。

### 修改默认启动命令

点击左侧设置按钮，修改默认启动命令。例如：

```text
claude --permission-mode=bypassPermissions
```

保存后，新开的窗口会使用新命令，已打开的会话不受影响。

### 查看用量

右上角 `Usage` 浮层默认收起，点击后展开：

- `Today`: 当天用量
- `5-hour block`: 当前或最近 5 小时块用量
- `Week`: 最新一周用量

用量会在启动时刷新一次，之后每 10 分钟自动刷新一次。也可以点击刷新按钮手动刷新。

## 日志

手动启动时可以把日志写到项目根目录：

```powershell
npm start > debug-electron.out.log 2> debug-electron.err.log
```

常见日志文件：

- `debug-electron.out.log`
- `debug-electron.err.log`

这些日志不会提交到 git。

## 常见故障

### 右上角用量显示 Failed

先在普通 PowerShell 或 cmd 中执行：

```powershell
ccusage daily --since 20260701 --json
ccusage blocks --json
ccusage weekly --json
```

如果命令不存在，安装或修复 `ccusage`。如果命令在终端可用但应用不可用，重启应用。

### Today 显示 No usage yet

表示当天 `ccusage daily --since YYYYMMDD --json` 返回空数据。跨天后的凌晨没有新请求时这是正常状态。

### Week 和 Today 数字一样

旧版本曾使用 `ccusage weekly --since 今天 --json`，会导致 Week 接近 Today。当前版本已改为 `ccusage weekly --json`。

### 窗口空白

执行：

```powershell
npm run build
npm start
```

如果仍然空白，检查：

- `src/preload/preload.cjs` 是否存在
- `src/main/main.js` 是否引用 `../preload/preload.cjs`
- `vite.config.js` 是否设置 `base: "./"`

### node-pty 启动失败

确认 Node.js 版本和依赖安装完整：

```powershell
npm install
npm test -- --run
```

如果还是失败，重新安装 Windows C++ 构建工具后再安装依赖。

## GitHub 上传

本机没有安装 GitHub CLI，也没有可用的 GitHub token 环境变量。推荐流程：

1. 在 GitHub 创建一个空仓库，例如 `claude-terminal-manager`
2. 回到本项目目录执行：

```powershell
git remote add origin https://github.com/<your-name>/claude-terminal-manager.git
git branch -M main
git push -u origin main
```

如果安装并登录 GitHub CLI，也可以执行：

```powershell
gh auth login
gh repo create claude-terminal-manager --private --source . --remote origin --push
```

## 项目结构

```text
src/
  main/        Electron 主进程、配置、会话和用量命令
  preload/     Renderer 安全桥接
  renderer/    React UI 和 xterm 终端
  shared/      共享配置、格式化和状态逻辑
```

## 注意事项

- 不要提交 `%APPDATA%\claude-terminal-manager\config.json`，其中包含本机路径和个人项目配置。
- 不要提交 `node_modules/`、`dist/` 或调试日志。
- 修改用量逻辑后至少执行 `npm test -- --run` 和 `npm run build`。
