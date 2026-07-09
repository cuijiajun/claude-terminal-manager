import { describe, expect, it } from "vitest";
import { addProject, removeProject } from "./projectStore.js";

describe("projectStore", () => {
  it("adds a trimmed project and defaults the command to bypass mode", () => {
    const result = addProject([], {
      name: "  Work App  ",
      cwd: "  E:\\myWorkspace\\work-app  ",
      command: ""
    });

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      name: "Work App",
      cwd: "E:\\myWorkspace\\work-app",
      command: "claude --permission-mode=bypassPermissions -c"
    });
    expect(result[0].id).toEqual(expect.any(String));
  });

  it("removes a project without changing the remaining projects", () => {
    const projects = [
      { id: "a", name: "A", cwd: "E:\\a", command: "claude --permission-mode=bypassPermissions -c" },
      { id: "b", name: "B", cwd: "E:\\b", command: "claude --continue" }
    ];

    expect(removeProject(projects, "a")).toEqual([projects[1]]);
  });
});
