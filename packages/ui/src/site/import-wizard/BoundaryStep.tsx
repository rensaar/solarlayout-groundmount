"use client";

import { Info } from "lucide-react";
import { Alert, Checkbox, Icon } from "@rensaar/ui";
import { fill } from "../../lib/words";
import { type MissingAction, SomethingMissing } from "./SomethingMissing";
import { StepPanel } from "./StepPanel";
import { type AlertWords, StepWarning } from "./StepWarning";
import type { BoundaryWords } from "./words";

/** 1 outline that may be the site's boundary, as the API found it. */
export interface BoundaryOutline {
  number: number;
  /** Its name in the file, when it has one. */
  name?: string;
  /** Written out: "186.4 ha". */
  area: string;
}

/** What an outline is called, here and on the map. */
export const outlineName = (
  { outlines }: Pick<BoundaryWords, "outlines">,
  { name, number }: Pick<BoundaryOutline, "name" | "number">,
): string => name ?? fill(outlines.unnamed, { number: String(number) });

export interface BoundaryStepProps {
  words: BoundaryWords;
  /** In the API's order, the largest first. */
  outlines: readonly BoundaryOutline[];
  /** The numbers of the ones that are the person's land. */
  chosen: readonly number[];
  onChosenChange: (numbers: number[]) => void;
  /** The site's revision, which this land does not match. Absent for a first import. */
  revision?: number;
  /** What is wrong with what is ticked, such as too much land. */
  warning?: AlertWords;
  /** Going on makes the person check obstacles and questions again. */
  rechecks?: boolean;
  onManually: () => void;
}

/** Step 1: which outlines in the file are the person's land. The bar goes on. */
export function BoundaryStep({
  words,
  outlines,
  chosen,
  onChosenChange,
  revision,
  warning,
  rechecks = false,
  onManually,
}: BoundaryStepProps) {
  const { boundary, changes } = words.wizard;
  const byHand: MissingAction = {
    label: changes.more.land,
    onClick: onManually,
  };
  return (
    <StepPanel title={boundary.title}>
      {revision === undefined ? null : (
        <Alert role="status">
          {fill(boundary.different, { revision: String(revision) })}
        </Alert>
      )}
      <StepWarning warning={warning} />
      <ul aria-label={boundary.list} className="grid">
        {outlines.map((outline) => (
          <li
            key={outline.number}
            className="flex min-h-touch min-w-0 items-center gap-2 border-t border-default px-2 first:border-t-0"
          >
            <div className="min-w-0 flex-1 wrap-anywhere">
              <Checkbox
                checked={chosen.includes(outline.number)}
                onCheckedChange={(on) => {
                  onChosenChange(
                    outlines
                      .map((it) => it.number)
                      .filter((n) =>
                        n === outline.number ? on : chosen.includes(n),
                      ),
                  );
                }}
              >
                {outlineName(words, outline)}
              </Checkbox>
            </div>
            <span className="shrink-0 text-sm text-muted tabular-nums">
              {outline.area}
            </span>
          </li>
        ))}
      </ul>
      {rechecks ? (
        <p role="status" className="flex items-start gap-2">
          <Icon icon={Info} className="mt-1 shrink-0 text-muted" />
          {boundary.recheck}
        </p>
      ) : null}
      <SomethingMissing title={changes.more.title} actions={[byHand]} />
    </StepPanel>
  );
}
