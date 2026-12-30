import { describe, expect, it } from "vitest";
import type { SiteShape } from "@solarlayout/ui/site/site-map";
import type { Defect } from "@/domain/site";
import { messages } from "@/lib/messages";
import { shapeFacts } from "./shape-card";

const { card, shape: words } = messages.site;
const shape: SiteShape = {
  id: "4",
  name: "Plot near the canal",
  use: "unmarked",
  folder: ["Survey", "Boundaries"],
  area: 312_000,
  geometry: {
    type: "Polygon",
    coordinates: [
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0],
      ],
    ],
  },
};
const facts = (defects: Defect[]) => ({ defects, namedType: "canal" as const });

describe("what a shape is, in words", () => {
  it("has its form, its size and its innermost folder", () => {
    const { about } = shapeFacts(shape);
    for (const part of [card.kind.area, "31.2 ha", "Boundaries"])
      expect(about).toContain(part);
    expect(about).not.toContain("Survey");
  });

  it("says what the name of a shape mentions, until it has a type", () => {
    expect(shapeFacts(shape, facts([])).hint).toBe(card.hint.canal);
    const marked: SiteShape = {
      ...shape,
      use: "obstacle",
      obstacleType: "road",
    };
    const said = shapeFacts(marked, facts([]));
    expect(said.hint).toBeUndefined();
    expect(said.about).toContain(words.type.road);
  });

  it("warns of a problem that is still there, and not of a repaired one", () => {
    const crossing = (state: Defect["state"]) =>
      shapeFacts(shape, facts([{ kind: "self-crossing", state }])).problem;
    expect(crossing("open")).toBe(card.problem.crossing);
    expect(crossing("undone")).toBe(card.problem.crossing);
    expect(crossing("repaired")).toBeUndefined();
  });
});
