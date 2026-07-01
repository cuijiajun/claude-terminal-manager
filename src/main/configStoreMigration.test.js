import { describe, expect, it } from "vitest";
import { normalizeConfig } from "./configStore.js";

describe("config migration", () => {
  it("drops legacy placeholder claude usage commands", () => {
    const config = normalizeConfig({
      claudeUsageCommands: {
        fiveHour: "claude usage 5h",
        week: "claude usage week"
      }
    });

    expect(config.claudeUsageCommands).toEqual({ fiveHour: "", week: "" });
  });
});
