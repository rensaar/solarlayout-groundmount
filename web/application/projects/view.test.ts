import { describe, expect, it } from "vitest";
import { fill, formatDate, formatMegawatts, megawatts, powerOf } from "./view";

describe("project values", () => {
  it("reads megawatts as whole watts and shows watts as megawatts", () => {
    expect(powerOf(12.5)).toEqual({ value: 12_500_000, unit: "W" });
    expect(powerOf(0.0000004)).toEqual({ value: 0, unit: "W" });
    expect(powerOf(undefined)).toBeUndefined();
    expect(megawatts({ value: 50_000_000, unit: "W" })).toBe(50);
  });

  it("writes capacity with Indian grouping and dates as the voice does", () => {
    expect(formatMegawatts({ value: 1_234_500_000, unit: "W" }, "MW")).toBe(
      "1,234.5 MW",
    );
    // 20:00 UTC is already the next day in India.
    expect(formatDate("2026-12-14T20:00:00Z")).toBe("15 Dec 2026");
  });

  it("fills placeholders and leaves unknown ones as written", () => {
    expect(fill("Use at most {limit} characters.", { limit: 120 })).toBe(
      "Use at most 120 characters.",
    );
    expect(fill("{count} of {total}", { count: 2 })).toBe("2 of {total}");
  });
});
