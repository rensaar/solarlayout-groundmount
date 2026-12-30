import { useState } from "react";
import type { ChangeGroupId } from "@solarlayout/ui/site/import-wizard";

const withInformation = (
  groups: readonly ChangeGroupId[],
): readonly ChangeGroupId[] =>
  groups.includes("information") ? groups : [...groups, "information"];

/**
 * The groups that are open in "Check": those of [start], until the user opens
 * or closes one. A setback that becomes one to check opens "More information"
 * after that too, as a mistake in it takes land away without a word. Closed
 * again, it stays closed until another setback is to check.
 */
export function useOpenGroups(
  start: readonly ChangeGroupId[],
  setbacksToCheck: readonly string[],
) {
  const [chosen, setChosen] = useState<readonly ChangeGroupId[]>();
  const [known, setKnown] = useState(setbacksToCheck);
  const isNew = setbacksToCheck.some((id) => !known.includes(id));
  if (isNew || setbacksToCheck.length !== known.length) {
    setKnown(setbacksToCheck);
    if (isNew && chosen) setChosen(withInformation(chosen));
  }
  const first = setbacksToCheck.length > 0 ? withInformation(start) : start;
  return [chosen ?? first, setChosen] as const;
}
