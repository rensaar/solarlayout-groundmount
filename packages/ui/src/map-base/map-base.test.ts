import { act, renderHook } from "@testing-library/react";
import type { Map as MapLibre } from "maplibre-gl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  closeFit,
  type MapGeometry,
  type MapPosition,
  type MapTokens,
  scaleAt,
  useImagery,
} from ".";
import { besideDrawing } from "./beside-drawing";
import { anchorOf, areaOf, contains, cornerOf } from "./geometry";

const square = (x: number, y: number, side: number): MapPosition[] => [
  [x, y],
  [x + side, y],
  [x + side, y + side],
  [x, y + side],
  [x, y],
];
const polygon = (...coordinates: MapPosition[][]): MapGeometry => ({
  type: "Polygon",
  coordinates,
});

describe("geometry", () => {
  it("leaves a hole out of the area", () => {
    const whole = areaOf(polygon(square(0, 0, 0.001)));
    const holed = areaOf(
      polygon(square(0, 0, 0.001), square(0.0002, 0.0002, 0.0005)),
    );
    // 0.001° is 111.2 m at the equator.
    expect(whole).toBeCloseTo(111.195 ** 2, -2);
    expect(holed / whole).toBeCloseTo(0.75, 3);
  });

  it("keeps the label inside an area whose centre is outside it", () => {
    const horseshoe = polygon([
      [0, 0],
      [9, 0],
      [9, 9],
      [8, 9],
      [8, 1],
      [1, 1],
      [1, 9],
      [0, 9],
      [0, 0],
    ]);
    expect(contains(horseshoe, anchorOf(horseshoe))).toBe(true);
  });

  it("finds an area's highest corner, then the rightmost", () => {
    expect(cornerOf(polygon(square(2, 3, 4)))).toEqual([6, 7]);
  });
});

it("never fits closer than 1 : 500", () => {
  const room = { top: 60, right: 8, bottom: 40, left: 8 };
  const t: MapTokens = { color: () => "", number: () => 0, dash: () => [] };
  for (const latitude of [0, 15.2, 47.5])
    expect(
      scaleAt(closeFit(room, t, 0, latitude).maxZoom, latitude),
    ).toBeCloseTo(500);
});

describe("the buttons beside a drawing", () => {
  const buttons = { width: 240, height: 40 };
  const map = { width: 1000, height: 600 };
  const padding = { top: 100, right: 16, bottom: 60, left: 16 };
  const place = (corner: [number, number], centre: [number, number]) => {
    const { left, top } = besideDrawing({
      corner: { x: corner[0], y: corner[1] },
      centre: { x: centre[0], y: centre[1] },
      buttons,
      map,
      padding,
      gap: 16,
    });
    return [left, top];
  };

  it("lead away from the drawing's centre", () => {
    expect(place([500, 300], [400, 280])).toEqual([516, 280]);
    expect(place([500, 300], [600, 280])).toEqual([244, 280]);
    expect(place([500, 300], [480, 200])).toEqual([380, 316]);
  });

  it("take another side where the map ends", () => {
    // No room on the right, so below.
    expect(place([900, 300], [700, 290])).toEqual([744, 316]);
  });

  it("stay on the map when the corner has left it", () => {
    expect(place([-400, 900], [-300, 700])).toEqual([16, 500]);
  });
});

describe("imagery", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  /** A map with imagery that reports its tiles when told to. */
  const start = () => {
    const on = new Map<string, (event: object) => void>();
    let whole = false;
    const map = {
      on: (name: string, run: (event: object) => void) => on.set(name, run),
      off: (name: string) => on.delete(name),
      getSource: () => ({ setTiles: () => undefined }),
      isSourceLoaded: () => whole,
    } as unknown as MapLibre;
    const hook = renderHook(() => useImagery(map, "tiles/{z}/{x}/{y}"));
    const tell = (name: string, event: object) => {
      act(() => {
        on.get(name)?.(event);
      });
    };
    return {
      state: () => hook.result.current,
      wait: (ms: number) => {
        act(() => {
          vi.advanceTimersByTime(ms);
        });
      },
      tile: (last = false) => {
        whole = last;
        tell("sourcedata", {
          sourceId: "imagery",
          tile: { state: "loaded" },
        });
      },
      /** Every tile was missing, and the map is done. */
      idle: () => {
        whole = true;
        tell("sourcedata", {
          sourceId: "imagery",
          tile: { state: "errored" },
        });
        tell("idle", {});
      },
      error: () => {
        tell("error", { sourceId: "imagery" });
      },
    };
  };

  it("mentions imagery only once it is slow, and not after it has come", () => {
    const { state, wait, tile } = start();
    wait(900);
    expect(state().state).toBe("quiet");
    wait(200);
    expect(state().state).toBe("loading");
    tile(true);
    expect(state().state).toBe("quiet");
    wait(20_000);
    expect(state().state).toBe("quiet");
  });

  it("falls back to the plain ground when no tile came, until asked again", () => {
    const { state, error } = start();
    error();
    expect(state()).toMatchObject({ state: "failed", broken: true });
    act(() => {
      state().retry();
    });
    expect(state()).toMatchObject({ state: "quiet", broken: false });
  });

  it("puts the notice away until a failure after another try", () => {
    const { state, error, wait } = start();
    error();
    act(() => {
      state().dismiss();
    });
    error();
    wait(20_000);
    expect(state()).toMatchObject({ state: "quiet", broken: true });
    act(() => {
      state().retry();
    });
    error();
    expect(state().state).toBe("failed");
  });

  it("has failed when the map has finished and no tile came", () => {
    const { state, idle } = start();
    idle();
    expect(state()).toMatchObject({ state: "failed", broken: true });
  });

  it("keeps the tiles it has when the rest are late", () => {
    const { state, wait, tile } = start();
    tile();
    wait(10_000);
    expect(state()).toMatchObject({ state: "failed", broken: false });
  });
});
