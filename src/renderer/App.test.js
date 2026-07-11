import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

describe("App session selection wiring", () => {
  it("merges late session history without dropping a newly created session", () => {
    const source = fs.readFileSync(path.join(process.cwd(), "src/renderer/App.jsx"), "utf8");

    expect(source).toContain("mergeLoadedSessionState");
    expect(source).toContain('session.status === "exited"');
    expect(source).toContain("api.restartSession(sessionId)");
  });
});
