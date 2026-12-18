import { describe, expect, it } from "vitest";
import { SITE_WORDS } from "@rensaar/ui/map";
import { siteLabels } from "./site-labels";

describe("the site components' words", () => {
  it("come from the catalog, for every key of the SiteWords card", () => {
    const labels = siteLabels();

    expect(Object.keys(labels).toSorted()).toEqual(
      Object.keys(SITE_WORDS).toSorted(),
    );
  });

  it("carry the figures and names each sentence is given", () => {
    const labels = siteLabels();

    expect(labels["summary.blocker.openDefect"]?.({ n: 1234 })).toContain(
      "1,234",
    );
    expect(
      labels["confirm.blocked.body"]?.({ list: ["L1", "L2"], unmarked: 3 }),
    ).toMatch(/L1.*L2.*3/);
    expect(labels["map.label"]?.({ n: 25, selected: 2 })).toMatch(/25.*2/);
    expect(
      labels["fix.joinedPlot.body"]?.({
        first: "Pt 1",
        last: "Pt 9",
        closing: "40 m",
      }),
    ).toMatch(/Pt 1.*Pt 9.*40 m/);
  });

  it("say 1 and many differently", () => {
    const labels = siteLabels();
    const count = labels["summary.notice.unmarked"];

    expect(count?.({ n: 1 })).not.toEqual(count?.({ n: 2 })?.replace("2", "1"));
  });
});
