import { describe, expect, it } from "vitest";
import type { DraftShape, SiteImport } from "@/domain/site";
import { startEdit } from "./commands";
import type { SiteBackend } from "./ports";

/** A draft whose place 4 is the pond of the current site. */
const backend = (pond: DraftShape["mark"]) => {
  const removed: { version: number; place: number }[] = [];
  const site = {
    startEdit: () =>
      Promise.resolve({
        ok: true,
        import: { id: "simp_1", version: 7 } as SiteImport,
      }),
    facts: () =>
      Promise.resolve({
        shapes: [
          { place: 3, mark: "plot", match: { id: "plot_1" } },
          { place: 4, mark: pond, match: { id: "obs_1" } },
        ],
      }),
    removeObstacle: ({ version }: { version: number }, place: number) => {
      removed.push({ version, place });
      return Promise.resolve({ ok: false, reason: "stale" });
    },
  } as unknown as SiteBackend;
  return { site, removed };
};

describe("a change started from an obstacle of the site", () => {
  const start = (site: SiteBackend, remove: boolean) =>
    startEdit(site, "prj_1", "key", { land: "obs_1", remove });

  it("opens the draft where that obstacle is, and removes it only when asked", async () => {
    const { site, removed } = backend("obstacle");
    await expect(start(site, false)).resolves.toMatchObject({ place: 4 });
    expect(removed).toEqual([]);
    await start(site, true);
    expect(removed).toEqual([{ version: 7, place: 4 }]);
  });

  it("does not remove it twice when a retry opens the same draft", async () => {
    const { site, removed } = backend("left-out");
    await expect(start(site, true)).resolves.toMatchObject({ place: 4 });
    expect(removed).toEqual([]);
  });
});
