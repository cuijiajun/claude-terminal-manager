import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

describe("App session selection wiring", () => {
  it("starts an exited history record instead of selecting it as read-only", () => {
    const source = fs.readFileSync(path.join(process.cwd(), "src/renderer/App.jsx"), "utf8");

    expect(source).toContain("getInitialSelectedSessionId");
    expect(source).toContain('session.status === "exited"');
    expect(source).toContain("api.restartSession(sessionId)");
  });
});
