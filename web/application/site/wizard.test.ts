import { describe, expect, it } from "vitest";
import type { DraftShape, ImportProgress } from "@/domain/site";
import { boundaryView, currentStep, stepsOf } from "./wizard";

const progress = (facts: Partial<ImportProgress> = {}): ImportProgress => ({
  plotsSuggested: false,
  obstaclesSuggested: false,
  areasToFix: [],
  plotsAccepted: 0,
  plotsToFix: [],
  boundaryDone: false,
  obstaclesWithoutType: 0,
  obstaclesChecked: false,
  questionsOpen: [],
  questionsAnswered: 0,
  readyToConfirm: false,
  ...facts,
});

const shape = (place: number, facts: Partial<DraftShape> = {}): DraftShape => ({
  place,
  folder: [],
  kind: "area",
  joinedFrom: [],
  defects: [],
  marks: ["plot", "obstacle", "left-out"],
  marksOff: [],
  joinable: false,
  factsTaken: [],
  blockers: [],
  notices: [],
  ...facts,
});

const at = (facts: Partial<ImportProgress>) =>
  currentStep(stepsOf(progress(facts)));

describe("the steps of an import", () => {
  it("leave out the questions when the file has none", () => {
    const ids = (facts: Partial<ImportProgress>) =>
      stepsOf(progress(facts)).map((it) => it.id);
    expect(ids({})).toEqual(["boundary", "obstacles", "check"]);
    // An answered one stays a step, so the steps do not change under the user.
    expect(ids({ questionsAnswered: 1 })).toContain("questions");
  });

  it("go on to the first one that is not finished", () => {
    expect(at({})).toBe("boundary");
    expect(at({ boundaryDone: true })).toBe("obstacles");
    const checked = { boundaryDone: true, obstaclesChecked: true };
    expect(at({ ...checked, questionsOpen: [3] })).toBe("questions");
    expect(at({ ...checked, questionsAnswered: 1 })).toBe("check");
    // Land that has to be fixed again comes first, whatever is done after it.
    expect(at({ ...checked, boundaryDone: false })).toBe("boundary");
  });

  it("stay where the user went back to, unless that step is locked now", () => {
    const steps = stepsOf(progress({ boundaryDone: true }));
    expect(currentStep(steps, "boundary")).toBe("boundary");
    expect(currentStep(steps, "check")).toBe("obstacles");
  });
});

describe("what the boundary step shows", () => {
  const outline = { place: 1, accepted: false };
  const NONE = { areasToFix: [], plotsToFix: [] };

  it("asks about an area to fix before anything else", () => {
    expect(
      boundaryView([shape(1), shape(4)], [outline], {
        areasToFix: [{ place: 4 }],
        plotsToFix: [{ place: 1 }],
      }),
    ).toEqual({ kind: "fix", place: 4 });
    // So is a plot that the user chose with an open boundary.
    expect(
      boundaryView([shape(2)], [], {
        areasToFix: [],
        plotsToFix: [{ place: 2 }],
      }),
    ).toEqual({ kind: "fix", place: 2 });
  });

  it("goes back to choosing by hand when a plot is not a suggested outline", () => {
    const plot = shape(1, { mark: "plot" });
    expect(boundaryView([plot], [{ place: 1, accepted: true }], NONE)).toEqual({
      kind: "suggestions",
    });
    expect(boundaryView([plot], [{ place: 3, accepted: false }], NONE)).toEqual(
      {
        kind: "choose",
      },
    );
  });

  it("offers a plot joined from the file's points, or says that it found none", () => {
    const joined = shape(7, {
      notices: ["joined-plot"],
      joinedFrom: [1, 2, 3],
    });
    expect(boundaryView([joined], [], NONE)).toEqual({
      kind: "join",
      place: 7,
    });
    expect(boundaryView([shape(1)], [], NONE)).toEqual({ kind: "none" });
  });
});
