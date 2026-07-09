import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("UsageOverlay refresh interval control", () => {
  it("wires fixed refresh interval options in the overlay", () => {
    const source = fs.readFileSync(path.join(process.cwd(), "src/renderer/components/UsageOverlay.jsx"), "utf8");

    expect(source).toContain("USAGE_REFRESH_OPTIONS");
    expect(source).toContain("onUpdateConfig");
    expect(source).toContain("usageRefreshSelect");
    expect(source).toContain("value: 60");
    expect(source).toContain("value: 300");
    expect(source).toContain("value: 600");
    expect(source).toContain("value: 1200");
    expect(source).toContain("value: 1800");
  });
});
