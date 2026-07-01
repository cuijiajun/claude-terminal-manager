import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

describe("main process window config", () => {
  it("loads the CommonJS preload file", () => {
    const main = fs.readFileSync(path.join(process.cwd(), "src/main/main.js"), "utf8");

    expect(main).toContain("../preload/preload.cjs");
    expect(main).not.toContain("../preload/preload.js");
  });
});
