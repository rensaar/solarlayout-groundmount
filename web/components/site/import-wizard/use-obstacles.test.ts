// @vitest-environment jsdom
import { createElement, useRef, useState } from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SiteMapHandle, SiteShape } from "@solarlayout/ui/site/site-map";
import { fill, plural } from "@/application/projects/view";
import type { MapArea, Selection, SiteSuggestion } from "@/domain/site";
import { messages } from "@/lib/messages";
import type { Wizard } from "./stage";
import { useLook } from "./use-look";
import { useObstacles } from "./use-obstacles";

type Suggested = SiteSuggestion["obstacles"][number];

const { card, wizard, edit } = messages.site;
const { obstacles: say, choose } = wizard;

const shape = (
  id: string,
  name: string,
  more: Partial<SiteShape> = {},
): SiteShape => ({
  id,
  name,
  use: "unmarked",
  geometry: { type: "Point", coordinates: [77, 17] },
  factsTaken: [
    { type: "tree", facts: [] },
    { type: "building", facts: [] },
  ],
  ...more,
});
const marked = { use: "obstacle", obstacleType: "building" } as const;
const suggest = (place: number, name: string): Suggested => ({
  place,
  name,
  type: "building",
});

/** The draft as the backend has it, and what was sent to it. */
let draft: {
  version: number;
  shapes: readonly SiteShape[];
  suggested: readonly Suggested[];
  isChecked: boolean;
  isRefusing: boolean;
};
let isCorrected: boolean;
let byHand: readonly string[];
let draw: () => void;
const go = vi.fn();

const backend = vi.hoisted(() => ({
  markShapes: vi.fn(),
  acceptObstacles: vi.fn(),
  checkObstacles: vi.fn(),
  removeObstacle: vi.fn(),
  describeShape: vi.fn(),
  shapesInMapArea: vi.fn(),
}));
vi.mock("@/components/site/actions", () => backend);

const setUse = (places: readonly number[], use: Partial<SiteShape>) =>
  draft.shapes.map((it) =>
    places.includes(Number(it.id)) ? { ...it, ...use } : it,
  );

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  Element.prototype.scrollIntoView = () => undefined;
  draft = {
    version: 1,
    shapes: [shape("1", "Plot", { use: "plot" })],
    suggested: [],
    isChecked: false,
    isRefusing: false,
  };
  isCorrected = false;
  byHand = [];
  backend.markShapes.mockImplementation(
    ({ selection, mark, type }: { selection: Selection } & Marking) => {
      const places = "places" in selection ? selection.places : swept;
      const use =
        mark === "obstacle"
          ? ({ use: "obstacle", obstacleType: type } as const)
          : ({ use: "left-out", obstacleType: undefined } as const);
      return { shapes: setUse(places, use) };
    },
  );
  backend.acceptObstacles.mockImplementation(
    ({ places }: { places: number[] }) => ({
      shapes: setUse(places, marked),
      suggested: [],
      isChecked: true,
    }),
  );
  backend.checkObstacles.mockReturnValue({ isChecked: true });
  backend.removeObstacle.mockImplementation(({ place }: { place: number }) => ({
    shapes: draft.shapes.filter((it) => it.id !== String(place)),
  }));
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

interface Marking {
  mark: "obstacle" | "left-out";
  type?: SiteShape["obstacleType"];
}
/** What the box on the map holds. */
const swept = [2, 3];

/** The step on a page, with a draft that changes as the backend's does. */
function open() {
  const shown = {
    stage: undefined as unknown as ReturnType<typeof useObstacles>,
  };
  function Step() {
    const [, setTurn] = useState(0);
    draw = () => setTurn((n) => n + 1);
    const look = useLook(useRef<SiteMapHandle>(null));
    const { version, shapes, suggested, isChecked } = draft;
    const isByHand = (it: SiteShape) => byHand.includes(it.id);
    const w = {
      draft: {
        id: "simp_1",
        version,
        progress: {
          obstaclesChecked: isChecked,
          obstaclesSuggested: suggested.length > 0,
        },
      },
      shapes: shapes.filter((it) => !isByHand(it)),
      byHand: shapes.filter(isByHand),
      onMap: shapes,
      byId: new Map(shapes.map((it) => [it.id, it])),
      facts: Object.fromEntries(
        shapes.map((it) => [
          it.id,
          { blockers: [], defects: [], notices: [], removable: isByHand(it) },
        ]),
      ),
      changes: [],
      suggestion: { obstacles: suggested },
      shapeNow: (it: SiteShape) => it,
      limits: [],
      corrected: isCorrected,
      ref: { projectId: "prj_1", importId: "simp_1" },
      pending: false,
      say: vi.fn(),
      look,
      go,
      change: async (
        send: (version: number) => Promise<Partial<typeof draft>>,
        done?: (passed: number) => void,
      ) => {
        const changed = await send(version);
        if (draft.isRefusing) return false;
        draft = { ...draft, ...changed, version: draft.version + 1 };
        draw();
        done?.(0);
        return true;
      },
    } as unknown as Wizard;
    shown.stage = useObstacles(w);
    return shown.stage.panel;
  }
  render(createElement(Step));
  const doing = (what: () => void) => act(async () => what());
  return {
    screen: () => shown.stage.screen,
    stage: () => shown.stage,
    /** The use that the map draws for a shape. */
    drawnAs: (id: string) =>
      shown.stage.map?.shapes?.find((it) => it.id === id)?.use,
    next: () => doing(() => shown.stage.primary?.onClick()),
    show: (what: Parameters<typeof shown.stage.show>[0]) =>
      doing(() => shown.stage.show(what)),
    click: (name: string) =>
      doing(() => fireEvent.click(screen.getByRole("button", { name }))),
    /** The tick of a group, or of a row in an open one. */
    tick: (name: string) =>
      doing(() => fireEvent.click(screen.getByRole("checkbox", { name }))),
    pickType: (type: string) =>
      doing(() =>
        fireEvent.change(screen.getByRole("combobox"), {
          target: { value: type },
        }),
      ),
    onMap: (what: (choosing: Choosing) => void) =>
      doing(() => what(shown.stage.map?.choosing as Choosing)),
    /** Another change than this step's, such as an undo in the bar. */
    changeDraft: (changed: Partial<typeof draft>) =>
      doing(() => {
        draft = { ...draft, ...changed, version: draft.version + 1 };
        draw();
      }),
    /** A click on a shape of the map. */
    lookAt: (id: string) =>
      doing(() => shown.stage.map?.onSelectedIdsChange?.([id], [])),
    undo: () => doing(() => shown.stage.ticks?.undo()),
  };
}
type Choosing = NonNullable<
  NonNullable<ReturnType<typeof useObstacles>["map"]>["choosing"]
>;

const buildings = edit.groups.buildings;

describe("the way through the step", () => {
  it("goes on without an obstacle, once the user said so", async () => {
    const step = open();
    expect(step.screen()).toBe("no-obstacles");
    await step.next();
    expect(backend.checkObstacles).toHaveBeenCalledOnce();
    expect(go).toHaveBeenCalledWith();
  });

  it("shows the marked obstacles, then the suggested ones, and the way back", async () => {
    draft.shapes = [shape("2", "Shed", marked), shape("3", "House")];
    draft.suggested = [suggest(3, "House")];
    const step = open();
    expect(step.screen()).toBe("obstacle-groups");
    await step.next();
    expect(step.screen()).toBe("suggested-obstacles");
    expect(backend.checkObstacles).not.toHaveBeenCalled();
    await step.click(wizard.back);
    expect(step.screen()).toBe("obstacle-groups");
  });
});

describe("the suggested obstacles", () => {
  beforeEach(() => {
    draft.shapes = [shape("2", "House"), shape("3", "Shed")];
    draft.suggested = [suggest(2, "House"), suggest(3, "Shed")];
  });

  it("are all accepted but the ones that the user cleared", async () => {
    const step = open();
    await step.lookAt("3");
    await step.click(card.obstacle.out);
    expect(step.drawnAs("2")).toBe("obstacle");
    expect(step.drawnAs("3")).toBe("unmarked");
    await step.next();
    expect(backend.acceptObstacles.mock.calls[0]?.[0].places).toEqual([2]);
    expect(go).toHaveBeenCalledWith();
  });

  it("stay cleared with a new version of the draft, and come back with an undo", async () => {
    const step = open();
    await step.tick(buildings);
    await step.undo();
    expect(step.drawnAs("2")).toBe("obstacle");
    await step.tick(buildings);
    await step.changeDraft({});
    expect(step.drawnAs("2")).toBe("unmarked");
    expect(step.stage().ticks?.canUndo).toBe(false);
  });

  it("are saved before the user marks more", async () => {
    const step = open();
    await step.click(say.groups.more);
    expect(backend.acceptObstacles).toHaveBeenCalledOnce();
    expect(go).toHaveBeenCalledWith("obstacles");
    expect(step.screen()).toBe("mark-obstacles");
  });

  it("stay on the screen when saving them is refused", async () => {
    draft.isRefusing = true;
    const step = open();
    await step.click(say.groups.more);
    expect(step.screen()).toBe("suggested-obstacles");
  });
});

describe("the marked obstacles", () => {
  beforeEach(() => {
    draft.shapes = [shape("2", "House", marked), shape("3", "Shed", marked)];
  });

  it("are left out when the user cleared them, and the step is done", async () => {
    const step = open();
    await step.tick(buildings);
    expect(step.drawnAs("2")).toBe("unmarked");
    await step.next();
    expect(backend.markShapes.mock.calls[0]?.[0]).toMatchObject({
      selection: { places: [2, 3] },
      mark: "left-out",
    });
    expect(backend.checkObstacles).toHaveBeenCalledOnce();
    expect(go).toHaveBeenCalledWith();
  });

  it("are not checked a second time", async () => {
    draft.isChecked = true;
    const step = open();
    await step.next();
    expect(backend.checkObstacles).not.toHaveBeenCalled();
    expect(go).toHaveBeenCalledWith();
  });

  it("keep what is cleared while one that was added by hand is removed", async () => {
    draft.shapes = [...draft.shapes, shape("9", "Tank", marked)];
    byHand = ["9"];
    const step = open();
    await step.tick(buildings);
    await step.click(fill(edit.removeOne, { name: "Tank" }));
    expect(backend.removeObstacle.mock.calls[0]?.[0].place).toBe(9);
    expect(step.drawnAs("9")).toBeUndefined();
    expect(step.drawnAs("2")).toBe("unmarked");
  });
});

describe("marking more shapes", () => {
  beforeEach(() => {
    draft.shapes = [
      shape("1", "Plot", { use: "plot" }),
      shape("2", "House"),
      shape("3", "Shed"),
      shape("4", "Wall"),
    ];
  });

  it("needs a type, then marks what is chosen, which is no longer ticked", async () => {
    const step = open();
    await step.click(say.none.mark);
    await step.onMap((map) => map.onChoose("2"));
    expect(
      screen.getByRole<HTMLButtonElement>("button", { name: say.needsType })
        .disabled,
    ).toBe(true);
    await step.pickType("building");
    expect(step.drawnAs("2")).toBe("obstacle");
    await step.click(plural(1, say.mark.building));
    expect(backend.markShapes.mock.calls[0]?.[0]).toMatchObject({
      selection: { places: [2] },
      mark: "obstacle",
      type: "building",
    });
    await step.click(plural(1, say.see));
    expect(step.screen()).toBe("obstacle-groups");
  });

  it("does not tick again what an undo of the mark brings back", async () => {
    const step = open();
    await step.show("all");
    await step.onMap((map) => map.onChoose("2"));
    await step.pickType("building");
    await step.click(plural(1, say.mark.building));
    await step.changeDraft({ shapes: setUse([2], { use: "unmarked" }) });
    expect(step.drawnAs("2")).toBe("unmarked");
    expect(step.stage().ticks?.canUndo).toBe(false);
  });

  it("looks at a plot instead of choosing it, and names a box on the map by its area", async () => {
    backend.shapesInMapArea.mockResolvedValue(swept.map(String));
    const area = { type: "Polygon" } as unknown as MapArea;
    const step = open();
    await step.show("all");
    await step.onMap((map) => map.onChoose("1"));
    expect(step.stage().ticks?.canUndo).toBe(false);
    expect(step.stage().map?.selectedIds).toEqual(["1"]);
    await step.onMap((map) => map.onSweep(area as never, "add"));
    await step.pickType("tree");
    await step.click(plural(2, say.mark.tree));
    expect(backend.markShapes.mock.calls[0]?.[0].selection).toEqual({
      mapArea: area,
    });
  });

  it("leads back to the suggestions while they wait", async () => {
    draft.suggested = [suggest(4, "Wall")];
    const step = open();
    await step.show("all");
    await step.click(choose.land.suggestions);
    expect(step.screen()).toBe("suggested-obstacles");
  });
});

describe("the details of an obstacle", () => {
  beforeEach(() => {
    draft.shapes = [shape("2", "House", marked)];
    draft.isChecked = true;
  });

  it("go back to the list they were opened from", async () => {
    const step = open();
    await step.lookAt("2");
    await step.click(card.obstacle.details);
    expect(step.screen()).toBe("obstacle-2");
    await step.click(say.editor.done);
    expect(step.screen()).toBe("obstacle-groups");
    expect(go).not.toHaveBeenCalled();
  });

  it.each([
    ["the last step", false],
    ["a corrected file", true],
  ])("go back to %s, which opened them", async (_, corrected) => {
    isCorrected = corrected;
    const step = open();
    await step.show({ id: "2" });
    expect(step.screen()).toBe("obstacle-2");
    await step.click(say.editor.done);
    expect(go).toHaveBeenCalledWith();
    expect(step.screen()).toBe("obstacle-groups");
  });

  it("close with an obstacle added by hand that the user removes", async () => {
    byHand = ["2"];
    const step = open();
    await step.show({ id: "2" });
    await step.click(edit.remove);
    expect(backend.removeObstacle.mock.calls[0]?.[0].place).toBe(2);
    expect(go).toHaveBeenCalledWith();
    expect(step.screen()).toBe("mark-obstacles");
  });
});

it("looks at the shape that the last step asks about, and goes back there", async () => {
  draft.shapes = [shape("2", "House")];
  const step = open();
  await step.show({ lookAt: "2" });
  expect(step.screen()).toBe("mark-obstacles");
  expect(step.stage().map?.selectedIds).toEqual(["2"]);
  expect(step.stage().primary).toBeUndefined();
  await step.click(wizard.check.back);
  expect(go).toHaveBeenCalledWith();
});
