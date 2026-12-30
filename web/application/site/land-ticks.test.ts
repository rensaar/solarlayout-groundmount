import { describe, expect, it } from "vitest";
import { inBox, lastTickWins, tickedPlots } from "./land-ticks";

// Outline 1 is joined from the lines 1 and 2 and holds the parcel 3. Outline 2 is the shape 5.
const outlines = [
  { number: 1, inside: [1, 2, 3] },
  { number: 2, place: 5, inside: [6] },
];

describe("land that is ticked together", () => {
  it("clears the outline when a shape inside it is ticked after it", () => {
    expect(
      lastTickWins(["outline-1", "5", "3"], ["outline-1", "5"], outlines),
    ).toEqual({ ids: ["5", "3"], outer: ["outline-1"], inner: [] });
  });

  it("clears every shape inside an outline that is ticked after them", () => {
    expect(
      lastTickWins(["3", "6", "2", "outline-1"], ["3", "6", "2"], outlines),
    ).toEqual({
      ids: ["6", "outline-1"],
      outer: [],
      inner: [
        { id: "2", outline: "outline-1" },
        { id: "3", outline: "outline-1" },
      ],
    });
  });

  it("keeps the outline when both are ticked at once, as with a box on the map", () => {
    expect(lastTickWins(["6", "5"], [], outlines).ids).toEqual(["5"]);
  });

  it("keeps an outline with its tick when a box holds it and what is in it", () => {
    const ticked = ["8", "5", "6"];
    expect(lastTickWins(ticked, ["8", "5"], outlines, ["5", "6"])).toEqual({
      ids: ["8", "5"],
      outer: [],
      // The shape had no tick to lose.
      inner: [],
    });
    expect(lastTickWins(ticked, ["8", "5"], outlines, ["6"]).ids).toEqual([
      "8",
      "6",
    ]);
  });

  it("leaves ticks alone that go together, also when one is taken away", () => {
    const kept = { ids: ["outline-1", "6"], outer: [], inner: [] };
    expect(lastTickWins(["outline-1", "6"], ["6"], outlines)).toEqual(kept);
    expect(
      lastTickWins(["outline-1", "6"], ["outline-1", "6", "9"], outlines),
    ).toEqual(kept);
  });
});

describe("a box on the map", () => {
  const joined = [{ number: 1, joinedFrom: [1, 2] }];

  it("holds a joined outline in place of its parts, when it holds all of them", () => {
    expect(inBox(["1", "2", "3"], joined)).toEqual(["3", "outline-1"]);
  });

  it("holds only the shapes when a part of the outline is not in it", () => {
    expect(inBox(["1", "3"], joined)).toEqual(["1", "3"]);
  });
});

describe("the ticks as the API takes them", () => {
  it("names an outline by its number, and a shape by its place, also one that is an outline", () => {
    expect(tickedPlots(["9", "5", "outline-1"], outlines)).toEqual({
      numbers: [1, 2],
      places: [9, 5],
    });
  });

  it("names no place when only outlines are ticked that are no shape yet", () => {
    expect(tickedPlots(["outline-1"], outlines)).toEqual({
      numbers: [1],
      places: [],
    });
  });
});
