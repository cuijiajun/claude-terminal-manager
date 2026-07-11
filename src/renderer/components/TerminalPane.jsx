import { FitAddon } from "@xterm/addon-fit";
import { Terminal } from "@xterm/xterm";
import { useEffect, useRef } from "react";
import { terminalApi } from "../terminalApi.js";
import { copyTerminalSelection, shouldCopyTerminalSelection } from "../terminalClipboard.js";
import { CLAUDE_NEWLINE_SEQUENCE, shouldInsertClaudeNewline } from "../terminalKeys.js";

export default function TerminalPane({ session, focusRequest = 0 }) {
  const hostRef = useRef(null);
  const terminalRef = useRef(null);
  const fitRef = useRef(null);
  const activeSessionIdRef = useRef(null);

  useEffect(() => {
    if (!hostRef.current) {
      return undefined;
    }

    const clipboard = { writeText: terminalApi.writeClipboardText };
    let terminal;
    const copySelectedText = () => copyTerminalSelection(terminal.getSelection(), clipboard);

    terminal = new Terminal({
      cursorBlink: true,
      customKeyEventHandler: (event) => {
        if (shouldCopyTerminalSelection(event, terminal.getSelection())) {
          copySelectedText();
          return false;
        }

        if (shouldInsertClaudeNewline(event)) {
          if (activeSessionIdRef.current) {
            terminalApi.writeTerminal(activeSessionIdRef.current, CLAUDE_NEWLINE_SEQUENCE);
          }
          event.preventDefault();
          return false;
        }

        return true;
      },
      fontFamily: '"Cascadia Mono", "JetBrains Mono", Consolas, monospace',
      fontSize: 12.5,
      lineHeight: 1.2,
      theme: {
        background: "#0f1216",
        foreground: "#d8dee9",
        cursor: "#f6c177",
        selectionBackground: "#3d4758",
        black: "#0f1216",
        red: "#f7768e",
        green: "#9ece6a",
        yellow: "#e0af68",
        blue: "#7aa2f7",
        magenta: "#bb9af7",
        cyan: "#7dcfff",
        white: "#d8dee9"
      }
    });
    const fitAddon = new FitAddon();

    terminal.loadAddon(fitAddon);
    terminal.open(hostRef.current);
    terminalRef.current = terminal;
    fitRef.current = fitAddon;

    const inputDispose = terminal.onData((data) => {
      if (activeSessionIdRef.current) {
        terminalApi.writeTerminal(activeSessionIdRef.current, data);
      }
    });

    const unsubscribe = terminalApi.onTerminalData(({ sessionId, data }) => {
      if (sessionId === activeSessionIdRef.current) {
        terminal.write(data);
      }
    });
    const unsubscribeClaudeNewline = terminalApi.onClaudeNewlineShortcut(() => {
      if (activeSessionIdRef.current) {
        terminalApi.writeTerminal(activeSessionIdRef.current, CLAUDE_NEWLINE_SEQUENCE);
        terminal.focus();
      }
    });

    const resizeObserver = new ResizeObserver(() => {
      fitAddon.fit();
      if (activeSessionIdRef.current) {
        terminalApi.resizeTerminal(activeSessionIdRef.current, terminal.cols, terminal.rows);
      }
    });
    resizeObserver.observe(hostRef.current);
    fitAddon.fit();

    const handleContextMenu = (event) => {
      terminal.focus();
      if (copySelectedText()) {
        event.preventDefault();
      }
    };
    hostRef.current.addEventListener("contextmenu", handleContextMenu);

    return () => {
      hostRef.current?.removeEventListener("contextmenu", handleContextMenu);
      resizeObserver.disconnect();
      inputDispose.dispose();
      unsubscribe();
      unsubscribeClaudeNewline();
      terminal.dispose();
    };
  }, []);

  useEffect(() => {
    const isRunning = session?.status === "running";
    activeSessionIdRef.current = isRunning ? session.id : null;
    const terminal = terminalRef.current;
    if (!terminal) {
      return;
    }

    terminal.clear();
    if (!session) {
      terminal.writeln("选择左侧项目或新增临时窗口后，这里会显示 Claude 终端。");
      return;
    }

    if (!isRunning) {
      terminal.writeln("历史会话记录");
      terminal.writeln(session.title);
      terminal.writeln(session.cwd);
      terminal.writeln("");
      terminal.writeln("原 cmd / Claude 进程已结束，这里只保留打开记录。");
      return;
    }

    terminal.writeln(`已切换到 ${session.title}`);
    terminal.writeln(session.cwd);
    terminal.writeln("");
    fitRef.current?.fit();
    terminalApi.resizeTerminal(session.id, terminal.cols, terminal.rows);
    window.requestAnimationFrame(() => {
      terminal.focus();
    });
  }, [session?.id, session?.status]);

  useEffect(() => {
    if (!focusRequest || !terminalRef.current || !activeSessionIdRef.current) {
      return;
    }

    window.requestAnimationFrame(() => {
      terminalRef.current?.focus();
    });
  }, [focusRequest]);

  return <div className="terminalHost" ref={hostRef} />;
}
