import { expect, test } from "vitest";
import type { DraftBuildableAreaPreview, SiteImport } from "@/domain/site";
import { buildableNow } from "./buildable";

const draft = (
  version: number,
  blockers: SiteImport["readiness"]["blockers"] = [],
) => ({ version, readiness: { blockers, notices: [] } });
const answer = (version: number): DraftBuildableAreaPreview => ({
  version,
  area: { value: 9000, unit: "m2" },
  shapes: [],
});

test("an area of the draft as it was before a change is never shown", () => {
  const read = { askedFor: 3, answer: answer(3) };
  expect(buildableNow(draft(3), read)).toBe(read.answer);
  expect(buildableNow(draft(4), read)).toBe("updating");
  // Asked before the change, and answered after it.
  const late = { askedFor: 3, answer: answer(4) };
  expect(buildableNow(draft(4), late)).toBe(late.answer);
});

test("a draft that cannot be saved has no area, also when one was read before", () => {
  const blocked = draft(3, [{ kind: "no-type", count: 1 }]);
  expect(buildableNow(blocked, { askedFor: 3, answer: answer(3) })).toBe(
    "notReady",
  );
});

test("a question without an answer says so, until the next change", () => {
  expect(buildableNow(draft(3), { askedFor: 3 })).toBe("failed");
  expect(buildableNow(draft(4), { askedFor: 3 })).toBe("updating");
});
