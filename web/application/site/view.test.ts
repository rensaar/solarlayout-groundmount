import { describe, expect, it } from "vitest";
import { formatArea, formatLength, formatLimit, latestDrafts } from "./view";

describe("site values", () => {
  it("shows land in hectares and lengths in metres, with Indian grouping", () => {
    expect(formatArea({ value: 1_124_000, unit: "m2" })).toBe("112.4 ha");
    expect(formatArea({ value: 123_456_789, unit: "m2" })).toBe("12,345.7 ha");
    expect(formatLength({ value: 9120.4, unit: "m" })).toBe("9,120 m");
  });

  it("writes the land file limit as the API's problems do, in binary megabytes", () => {
    expect(formatLimit(25 * 1024 * 1024)).toBe("25 MB");
    expect(formatLimit(512 * 1024)).toBe("0.5 MB");
  });

  it("offers the drafts still in review, newest first", () => {
    const at = (
      id: string,
      state: "draft" | "confirmed" | "discarded",
      createdAt: string,
    ) => ({
      id,
      state,
      createdAt,
      updatedAt: createdAt,
      version: 0,
      source: { date: createdAt, addedBy: "usr_1" },
    });

    const drafts = latestDrafts([
      at("a", "draft", "2026-12-17T10:00:00Z"),
      at("b", "confirmed", "2026-12-18T09:00:00Z"),
      at("c", "draft", "2026-12-18T10:00:00Z"),
      at("d", "discarded", "2026-12-18T11:00:00Z"),
    ]);

    expect(drafts.map((it) => it.id)).toEqual(["c", "a"]);
  });
});
