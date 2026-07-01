import { describe, expect, it } from "vitest";
import config from "../../vite.config.js";

describe("vite config", () => {
  it("uses relative asset paths so Electron loadFile can load renderer assets", () => {
    expect(config.base).toBe("./");
  });
});
