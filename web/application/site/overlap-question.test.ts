import { describe, expect, it } from "vitest";
import type { SiteShape } from "@solarlayout/ui/site/site-map";
import { fill } from "@/application/projects/view";
import type {
  Geometry,
  Overlap,
  OverlapAnswer,
  OverlapAnswers,
} from "@/domain/site";
import { messages } from "@/lib/messages";
import { overlapOnMap, overlapQuestion } from "./overlap-question";
import { askedOf, joinedParts, keepersOf, questionAt } from "./overlaps";
import { solvedGroups } from "./solved-overlaps";
import { formatArea } from "./view";

const words = messages.site.wizard.overlap;
const m2 = (value: number) => ({ value, unit: "m2" as const });
const square = (at: number): Geometry => ({
  type: "Polygon",
  coordinates: [
    [
      [at, 0],
      [at + 1, 0],
      [at + 1, 1],
      [at, 0],
    ],
  ],
});
const [A, B] = [1, 2];
const NAMES: Record<number, string> = { 1: "Plot A", 2: "Plot B", 3: "Plot C" };
const nameOf = (place: number) => NAMES[place] ?? "";

const overlap: Overlap = {
  places: [A, B],
  state: "to-solve",
  area: m2(18_000),
  land: [square(5)],
  canKeep: [A, B],
};
const plot = (place: number, area: number) => ({
  place,
  area: m2(area),
  geometry: square(place * 10),
});
const answer = (
  kind: OverlapAnswer["kind"],
  place: number,
  facts: Partial<OverlapAnswer> = {},
): OverlapAnswer => ({
  kind,
  place,
  appliesNow: false,
  plots: [plot(A, 600_000), plot(B, 300_000)],
  gone: [],
  ...facts,
});
const keepA = answer("keep", A);
const keepB = answer("keep", B);
const join = answer("join", A, {
  plots: [{ area: m2(900_000), geometry: square(40) }],
  gone: [A, B],
});
const noB = answer("leave-out", B, { plots: [plot(A, 600_000)], gone: [B] });
const noA = answer("leave-out", A, { plots: [plot(B, 300_000)], gone: [A] });

const answersOf = (
  answers: OverlapAnswer[],
  facts: Partial<OverlapAnswers> = {},
): OverlapAnswers => ({
  version: 1,
  places: [A, B],
  area: overlap.area,
  land: overlap.land,
  cannotKeep: [],
  answers,
  ...facts,
});
const ask = (
  answers: OverlapAnswers,
  about: Overlap = overlap,
  others: Overlap[] = [about],
  names = nameOf,
) => overlapQuestion({ overlap: about, others, answers, nameOf: names });
const idsOf = (choices: readonly { id: string }[] | undefined) =>
  choices?.map((it) => it.id);

describe("the question about 2 plots that overlap", () => {
  it("offers the better answers first, and leaving a plot out on its own screen", () => {
    const question = ask(answersOf([keepA, keepB, join, noB, noA]));

    expect(idsOf(question.choices)).toEqual(["keep-1", "keep-2", "join-1"]);
    expect(question.leaveOut?.link).toBe(words.leaveOut.one);
    expect(idsOf(question.leaveOut?.choices)).toEqual([
      "leave-out-2",
      "leave-out-1",
    ]);
    // Each says what becomes of the other plot.
    expect(question.choices?.[0].detail).toContain(formatArea(m2(300_000)));
    expect(question.choices?.[1]?.detail).toContain(formatArea(m2(600_000)));
  });

  it("has all answers in view when neither plot can keep the land", () => {
    const question = ask(answersOf([join, noB, noA], { cannotKeep: [A, B] }));

    expect(question.title).toBe(
      fill(words.title.cross, { one: "Plot A", other: "Plot B" }),
    );
    expect(question.body).toContain(words.body.neither);
    expect(idsOf(question.choices)).toHaveLength(3);
    expect(question.leaveOut).toBeUndefined();
  });

  it("says what the only answer gives, and where a plot can be left out", () => {
    const question = ask(answersOf([join], { cannotKeep: [A, B] }));

    expect(question.body).toContain(formatArea(m2(900_000)));
    expect(question.body).toContain(words.body.newFile);
  });

  it("says why 1 of the 2 cannot keep the land", () => {
    const { body } = ask(
      answersOf([keepA, join, noB, noA], { cannotKeep: [B] }),
    );
    expect(body).toContain(
      fill(words.body.cannot, { name: "Plot B", other: "Plot A" }),
    );
  });

  it("says that a plot lies inside the other only when that one has all its land", () => {
    const swallowed = answer("keep", A, { plots: [plot(A, 9)], gone: [B] });
    const answers = answersOf([swallowed, keepB, join, noA]);
    const inside = fill(words.title.inside, {
      inner: "Plot B",
      outer: "Plot A",
    });
    expect(ask(answers).title).toBe(inside);
    // 1 plot can be left out: the link names it.
    expect(ask(answers).leaveOut?.link).toBe(
      fill(words.leaveOut.label, { name: "Plot A" }),
    );
    // The rest of its land is in a third plot.
    const third: Overlap = {
      ...overlap,
      places: [B, 3],
      state: "answered",
      keptBy: 3,
    };
    expect(ask(answers, overlap, [overlap, third]).title).not.toBe(inside);
  });

  it("starts at the answer that applies now, which changes nothing", () => {
    const now = { ...keepB, appliesNow: true };
    const question = ask(answersOf([keepA, now, join]), {
      ...overlap,
      state: "strip-fixed",
      keptBy: B,
    });
    expect(question.start).toBe("keep-2");
    expect(question.choices?.[1]?.action).toBe(words.keepNow);
    expect(question.body).toContain("Plot B");
  });

  it("leaves long names to the choices", () => {
    const long = (place: number) =>
      `Survey No. 214/${place}, upper terrace (revised)`;
    const question = ask(answersOf([keepA]), overlap, [overlap], long);
    expect(question.title).toBe(words.title.short);
    expect(question.choices?.[0].label).toContain(long(A));
    expect(question.choices?.[0].action).toBe(words.keep.actionShort);
  });
});

describe("the 2 plots on the map with an answer", () => {
  const shape = (place: number): SiteShape => ({
    id: String(place),
    name: nameOf(place),
    use: "plot",
    geometry: square(place),
    statuses: ["defect"],
  });
  const shapes = [shape(A), shape(B), shape(3)];

  it("draws the plot that keeps the land as selected, and the shared land in it", () => {
    const map = overlapOnMap(shapes, keepA, answersOf([keepA]));

    expect(map.selectedIds).toEqual(["1"]);
    expect(map.shapes[1]?.geometry).toEqual(square(20));
    expect(map.shapes[1]?.statuses).toBeUndefined();
    expect(map.shapes[2]).toBe(shapes[2]);
    expect(map.outlines).toContainEqual({
      geometry: overlap.land[0],
      label: formatArea(overlap.area),
      look: "shared",
    });
  });

  it("says no size in 1 of several places, as the size is of all together", () => {
    const land = [square(5), square(7)];
    const map = overlapOnMap(shapes, keepA, answersOf([keepA], { land }));
    const shared = map.outlines.filter((it) => it.look === "shared");
    expect(shared.map((it) => it.label)).toEqual(["", ""]);
  });

  it("draws a joined plot in the place of the larger one", () => {
    const { shapes: drawn, outlines } = overlapOnMap(
      shapes,
      join,
      answersOf([join]),
    );
    expect(drawn[0]?.geometry).toEqual(square(40));
    // The other one is part of it now, so it is not left out.
    expect(drawn.map((it) => it.id)).toEqual(["1", "3"]);
    expect(outlines.every((it) => it.label === "")).toBe(true);
  });

  it("names the plot that is left out, and selects the other one", () => {
    const map = overlapOnMap(shapes, noB, answersOf([noB]));
    expect(map.selectedIds).toEqual(["1"]);
    expect(map.outlines.map((it) => it.label)).toEqual([
      "",
      fill(words.leaveOut.onMap, { name: "Plot B" }),
    ]);
  });
});

describe("the overlaps of a draft", () => {
  const strip: Overlap = { ...overlap, state: "strip-fixed", keptBy: A };
  const answered: Overlap = {
    ...overlap,
    places: [A, 3],
    state: "answered",
    keptBy: 3,
  };

  it("count the answered ones as asked, and what the import fixed not", () => {
    const overlaps = [overlap, strip, answered];
    expect(questionAt({ overlaps, joinedPlots: [] })).toEqual({
      number: 2,
      count: 2,
    });
  });

  it("count 2 plots once that have answered land and land to solve", () => {
    const overlaps = [overlap, { ...answered, places: overlap.places }];
    expect(questionAt({ overlaps, joinedPlots: [] })).toEqual({
      number: 1,
      count: 1,
    });
  });

  it("count a join as answered, 1 less than the plots it was joined from", () => {
    const joinedPlots = [{ place: 9, from: [5, 6, 7] }];
    expect(questionAt({ overlaps: [overlap], joinedPlots })).toEqual({
      number: 3,
      count: 3,
    });
  });

  it("know each part of a plot that was joined twice, and not the points of a part", () => {
    const shapes = [
      { place: 1, joinedFrom: [] },
      { place: 2, joinedFrom: [21, 22, 23] },
      { place: 3, joinedFrom: [] },
      { place: 4, joinedFrom: [1, 2] },
      { place: 5, joinedFrom: [4, 3] },
    ];
    const parts = joinedParts([{ place: 5, from: [1, 2, 3] }], shapes);
    expect([...parts].sort()).toEqual([1, 2, 3, 4]);
  });

  it("ask the land to solve of a pair before its fixed strip", () => {
    expect(askedOf([overlap, strip], { pair: "1-2" })).toBe(overlap);
    expect(askedOf([strip], "first")).toBeUndefined();
  });

  it("say who has the land, in a group for each kind", () => {
    const groups = solvedGroups({
      draft: {
        overlaps: [overlap, strip, answered],
        joinedPlots: [{ place: 9, from: [A, B, 3] }],
      },
      nameOf,
    });
    expect(groups.map((it) => it.kind)).toEqual(["strip", "kept", "joined"]);
    expect(groups[1]?.lines[0]?.text).toBe(
      fill(words.solved.answered, {
        keeper: "Plot C",
        other: "Plot A",
        area: formatArea(overlap.area),
      }),
    );
    // A joined pair is undone, not asked again.
    expect(groups[2]?.lines[0]?.pair).toBeUndefined();
  });
});

describe("the plots that keep land of another one", () => {
  it("names each of them once, and none for a plot that keeps the land or is asked about", () => {
    const kept = { ...overlap, state: "answered" as const, keptBy: A };
    const strip = { ...kept, state: "strip-fixed" as const };
    const third: Overlap = { ...overlap, places: [B, 3] };

    expect(keepersOf([kept, strip, third], B)).toEqual([A]);
    expect(keepersOf([kept, strip, third], A)).toEqual([]);
    expect(keepersOf([third], B)).toEqual([]);
  });
});
