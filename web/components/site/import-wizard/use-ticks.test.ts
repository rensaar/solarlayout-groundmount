// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { type TickStep, useTicks } from "./use-ticks";

const NONE: readonly string[] = [];

/** The ticks of a screen, and what a person does with them. */
function screen(options: () => Parameters<typeof useTicks<string>>[1]) {
  const { result, rerender } = renderHook(() => useTicks(NONE, options()));
  return {
    rerender,
    ids: () => result.current.ids,
    steps: () => result.current.steps,
    saved: (ids: readonly string[]) => act(() => result.current.saved(ids)),
    /** A click on each, which ticks it or takes its tick away. */
    click(...clicked: string[]) {
      let step: TickStep<string> | undefined;
      act(() => {
        const { ids, choose } = result.current;
        step = choose([
          ...ids.filter((id) => !clicked.includes(id)),
          ...clicked.filter((id) => !ids.includes(id)),
        ]);
      });
      if (!step) throw new Error("The click changed nothing");
      return step;
    },
    undo: (step?: object) => act(() => result.current.steps.undo(step)),
    redo: () => act(() => result.current.steps.redo()),
  };
}

describe("the ticks of a screen", () => {
  it("stay while another mark is saved, and go with their own", () => {
    const marked = new Set<string>();
    const it = screen(() => ({ has: (id) => !marked.has(id) }));
    it.click("pond");
    const sent = it.ids();
    it.click("road");

    marked.add("pond");
    it.rerender();
    expect(it.ids()).toEqual(["road"]);

    it.saved(sent);
    // An undo takes the mark back, and not the tick with it.
    marked.delete("pond");
    it.rerender();
    expect(it.ids()).toEqual(["road"]);
    it.undo();
    expect(it.ids()).toEqual([]);
    expect(it.steps().canUndo).toBe(false);
  });

  it("are taken back the last one first, 1 action at a time, and brought back", () => {
    const it = screen(() => ({}));
    it.click("line");
    it.click("pond", "road");

    it.undo();
    expect(it.ids()).toEqual(["line"]);
    it.undo();
    expect(it.ids()).toEqual([]);
    expect(it.steps().canUndo).toBe(false);

    it.redo();
    expect(it.ids()).toEqual(["line"]);
    it.click("tree");
    expect(it.steps().canRedo).toBe(false);
  });

  it("give back 1 of them alone, which the next undo does not take again", () => {
    const it = screen(() => ({}));
    it.click("pond");
    const line = it.click("line");
    it.click("road");

    it.undo(line);
    expect(it.ids()).toEqual(["pond", "road"]);
    it.undo();
    expect(it.ids()).toEqual(["pond"]);
    it.undo();
    expect(it.ids()).toEqual([]);
  });

  it("hold a step until it is taken back or its shape is ticked again", () => {
    const it = screen(() => ({}));
    const line = it.click("line");
    it.click("road");
    expect(it.steps().holds(line)).toBe(true);
    it.click("line");
    expect(it.steps().holds(line)).toBe(false);
    it.undo();
    expect(it.steps().holds(line)).toBe(true);
    it.undo(line);
    expect(it.steps().holds(line)).toBe(false);
  });

  it("have no steps left with a new version of the draft, also where they stay", () => {
    let version = 1;
    const gone = screen(() => ({ key: version }));
    const kept = screen(() => ({ key: version, stays: true }));
    for (const it of [gone, kept]) {
      it.click("pond");
      it.click("line");
      it.undo();
    }
    version = 2;
    for (const it of [gone, kept]) {
      it.rerender();
      expect(it.steps()).toMatchObject({ canUndo: false, canRedo: false });
    }
    expect(gone.ids()).toEqual([]);
    expect(kept.ids()).toEqual(["pond"]);
  });
});
