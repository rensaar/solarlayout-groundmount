import { describe, expect, it } from "vitest";
import { toBuildInfoView } from "./queries";

describe("toBuildInfoView", () => {
  it("keeps the full commit and adds a 12-character short form", () => {
    const view = toBuildInfoView({
      version: "0.1.0",
      commit: "732d89f0c1e5b6a4d3f2e1d0c9b8a7f6e5d4c3b2",
    });

    expect(view.shortCommit).toBe("732d89f0c1e5");
    expect(view.commit).toHaveLength(40);
  });
});
