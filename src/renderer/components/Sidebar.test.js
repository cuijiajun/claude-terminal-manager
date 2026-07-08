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
});
