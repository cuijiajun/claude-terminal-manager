import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("Sidebar session rename wiring", () => {
  it("wires inline session rename controls", () => {
    const source = fs.readFileSync(path.join(process.cwd(), "src/renderer/components/Sidebar.jsx"), "utf8");

    expect(source).toContain("onRenameSession");
    expect(source).toContain("sessionRenameInput");
    expect(source).toContain("Pencil");
  });

  it("confirms before closing a session", () => {
    const source = fs.readFileSync(path.join(process.cwd(), "src/renderer/components/Sidebar.jsx"), "utf8");

    expect(source).toContain("confirmCloseSession");
    expect(source).toContain("pendingCloseSession");
    expect(source).toContain("closeConfirmPanel");
    expect(source).not.toContain("window.confirm");
    expect(source).toContain("关闭会话");
  });

  it("wires a file browser action for each session", () => {
    const source = fs.readFileSync(path.join(process.cwd(), "src/renderer/components/Sidebar.jsx"), "utf8");

    expect(source).toContain("onOpenSessionDirectory");
    expect(source).toContain("FolderOpen");
    expect(source).toContain("打开文件夹");
  });

  it("keeps the project entry section pinned to the bottom", () => {
    const source = fs.readFileSync(path.join(process.cwd(), "src/renderer/styles.css"), "utf8");

    expect(source).toContain(".projectsSection");
    expect(source).toContain("margin-top: auto");
    expect(source).toContain("flex: 0 0 auto");
  });
});
