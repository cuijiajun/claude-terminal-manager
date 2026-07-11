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
    expect(source).toContain("floatingConfirmPanel");
    expect(source).toContain("clientX");
    expect(source).toContain("clientY");
    expect(source).not.toContain("window.confirm");
    expect(source).toContain("删除会话");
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
    expect(source).toContain(".sidebarSpacer");
    expect(source).toContain("flex: 1 1 auto");
    expect(source).toContain("flex: 0 0 auto");
  });

  it("fills a blank project name from typed working directory", () => {
    const source = fs.readFileSync(path.join(process.cwd(), "src/renderer/components/Sidebar.jsx"), "utf8");

    expect(source).toContain("getDirectoryName");
    expect(source).toContain("shouldAutofillProjectName");
    expect(source).toContain("updateProjectDirectory");
    expect(source).toContain("name: shouldAutofillProjectName(value) ? getDirectoryName(cwd) : value.name");
  });

  it("confirms before removing a saved project", () => {
    const source = fs.readFileSync(path.join(process.cwd(), "src/renderer/components/Sidebar.jsx"), "utf8");

    expect(source).toContain("pendingRemoveProject");
    expect(source).toContain("confirmRemoveProject");
    expect(source).toContain("removeConfirmPanel");
    expect(source).toContain("确认删除");
  });

  it("labels the project save form as an add-project area", () => {
    const source = fs.readFileSync(path.join(process.cwd(), "src/renderer/components/Sidebar.jsx"), "utf8");

    expect(source).toContain("projectFormTitle");
    expect(source).toContain("添加项目");
  });
});
