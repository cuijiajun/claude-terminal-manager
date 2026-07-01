import { describe, expect, it } from "vitest";
import {
  formatCompactNumber,
  formatCurrency,
  formatMinutes,
  getUsageDisplay,
  getUsageRows
} from "./usagePresentation.js";

describe("usage presentation formatting", () => {
  it("formats currency with two decimals", () => {
    expect(formatCurrency(76.36507155000001)).toBe("$76.37");
  });

  it("formats large token counts compactly", () => {
    expect(formatCompactNumber(69216714)).toBe("69.2M");
    expect(formatCompactNumber(1414)).toBe("1.4K");
    expect(formatCompactNumber(1000)).toBe("1K");
  });

  it("formats minutes as hours and minutes", () => {
    expect(formatMinutes(141)).toBe("2h 21m left");
    expect(formatMinutes(8)).toBe("8m left");
  });

  it("builds a compact daily display from totals", () => {
    expect(
      getUsageDisplay({
        label: "Today",
        command: "ccusage daily --since 20260630 --json",
        status: "ok",
        data: {
          totals: {
            totalCost: 76.36507155000001,
            totalTokens: 69216714,
            outputTokens: 610626
          }
        }
      })
    ).toEqual({
      label: "Today",
      value: "$76.37",
      accent: "69.2M tokens",
      meta: "610.6K output",
      state: "ok",
      title: "ccusage daily --since 20260630 --json"
    });
  });

  it("shows an explicit empty state when today's usage has no rows yet", () => {
    expect(
      getUsageDisplay({
        label: "Today",
        command: "ccusage daily --since 20260701 --json",
        status: "ok",
        data: []
      })
    ).toMatchObject({
      label: "Today",
      value: "No usage yet",
      accent: "No token data",
      meta: ""
    });
  });

  it("uses the latest weekly row instead of all-time totals", () => {
    expect(
      getUsageDisplay({
        label: "Week",
        command: "ccusage weekly --json",
        status: "ok",
        data: {
          weekly: [
            { week: "2026-06-21", totalCost: 11, totalTokens: 1000 },
            { week: "2026-06-28", totalCost: 295.57308235, totalTokens: 195397287 }
          ],
          totals: { totalCost: 1414.6253651549998, totalTokens: 1486992536 }
        }
      }).value
    ).toBe("$295.57");
  });

  it("uses the active 5-hour block and shows burn/projection details", () => {
    expect(
      getUsageDisplay({
        label: "5-hour block",
        command: "ccusage blocks --json",
        status: "ok",
        data: {
          blocks: [
            { isActive: false, isGap: false, costUSD: 1, totalTokens: 100 },
            {
              isActive: true,
              isGap: false,
              costUSD: 49.45842725,
              totalTokens: 53251700,
              burnRate: { costPerHour: 20.065801515396206 },
              projection: { remainingMinutes: 141 }
            }
          ]
        }
      })
    ).toMatchObject({
      value: "$49.46",
      accent: "53.3M tokens",
      meta: "$20.07/h / 2h 21m left"
    });
  });

  it("only returns rows that exist", () => {
    const rows = getUsageRows({
      today: { label: "Today", status: "ok", data: { totals: { totalCost: 1, totalTokens: 2 } } },
      claudeFiveHour: undefined
    });

    expect(rows.map((row) => row.label)).toEqual(["Today"]);
  });

  it("orders the usage rows for quick scanning", () => {
    const rows = getUsageRows({
      week: { label: "Week", status: "ok", data: { totals: { totalCost: 3, totalTokens: 4 } } },
      today: { label: "Today", status: "ok", data: { totals: { totalCost: 1, totalTokens: 2 } } },
      fiveHour: { label: "5-hour block", status: "ok", data: { blocks: [{ costUSD: 5, totalTokens: 6 }] } }
    });

    expect(rows.map((row) => row.label)).toEqual(["Today", "5-hour block", "Week"]);
  });
});
