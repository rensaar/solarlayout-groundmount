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
});
