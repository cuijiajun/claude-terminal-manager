import { describe, expect, it } from "vitest";
import { formatUsageDate } from "./date.js";

describe("formatUsageDate", () => {
  it("formats local date as YYYYMMDD for usage commands", () => {
    expect(formatUsageDate(new Date(2026, 5, 30, 9, 15))).toBe("20260630");
  });
});
