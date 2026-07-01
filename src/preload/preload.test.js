import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

describe("preload script", () => {
  it("uses CommonJS because Electron loads preload outside the ESM package context", () => {
    const preload = fs.readFileSync(path.join(process.cwd(), "src/preload/preload.cjs"), "utf8");

    expect(preload).toContain("require(\"electron\")");
    expect(preload).not.toMatch(/^\s*import\s/m);
  });
});
