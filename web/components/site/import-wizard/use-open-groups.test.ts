// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ChangeGroupId } from "@solarlayout/ui/site/import-wizard";
import { useOpenGroups } from "./use-open-groups";

/** The groups of "Check", with what the user opens and which setbacks are to check. */
function check(...first: string[]) {
  const { result, rerender } = renderHook(
    (toCheck: readonly string[]) => useOpenGroups(["fix"], toCheck),
    { initialProps: first },
  );
  return {
    open: () => result.current[0],
    choose: (...groups: ChangeGroupId[]) =>
      act(() => result.current[1](groups)),
    toCheck: (...ids: string[]) => rerender(ids),
  };
}

describe("the open groups of Check", () => {
  it("show a setback to check, also after the user opened another group", () => {
    const it = check();
    it.choose("fix", "corrected");
    it.toCheck("pond");
    expect(it.open()).toEqual(["fix", "corrected", "information"]);
  });

  it("leave it closed once the user closed it, until another setback is to check", () => {
    const it = check("pond");
    expect(it.open()).toContain("information");
    it.choose("fix");
    it.toCheck("pond");
    expect(it.open()).toEqual(["fix"]);
    it.toCheck("pond", "road");
    expect(it.open()).toEqual(["fix", "information"]);
  });

  it("show it when 1 setback takes the place of another, or comes back", () => {
    const it = check("pond");
    it.choose();
    it.toCheck("road");
    expect(it.open()).toEqual(["information"]);
    it.choose();
    it.toCheck();
    expect(it.open()).toEqual([]);
    it.toCheck("road");
    expect(it.open()).toEqual(["information"]);
  });
});
