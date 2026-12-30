"use client";

import { Info } from "lucide-react";
import { Alert, Icon } from "@rensaar/ui";
import type { ReactNode } from "react";
import { fill } from "../../lib/words";
import { type MissingAction, SomethingMissing } from "./SomethingMissing";
import { StepPanel } from "./StepPanel";
import { type AlertWords, StepWarning } from "./StepWarning";
import { TickRow } from "./TickRow";
import type { BoundaryWords } from "./words";

/** Land that may be the site's: an outline that the API found, or a shape that the person chose by hand. */
export interface BoundaryOutline {
  id: string;
  name: string;
  /** Written out: "186.4 ha". */
  area?: string;
}

/** What an outline is called, here and on the map. */
export const outlineName = (
  { outlines }: Pick<BoundaryWords, "outlines">,
  { name, number }: { name?: string; number: number },
): string => name ?? fill(outlines.unnamed, { number: String(number) });

export interface BoundaryStepProps {
  words: BoundaryWords;
  /** In the API's order, the largest first. */
  outlines: readonly BoundaryOutline[];
  /** The ids of the ones that are the person's land. */
  chosen: readonly string[];
  onTick: (id: string, isTicked: boolean) => void;
  /** The one that the person looks at, here or on the map. */
  lookedAtId?: string;
  onLook: (id: string) => void;
  /** The `ShapeCard` of it. */
  card?: ReactNode;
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
  onTick,
  lookedAtId,
  onLook,
  card,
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
    <StepPanel title={boundary.title} card={card}>
      {revision === undefined ? null : (
        <Alert role="status">
          {fill(boundary.different, { revision: String(revision) })}
        </Alert>
      )}
      <StepWarning warning={warning} />
      <ul aria-label={boundary.list} className="grid">
        {outlines.map(({ id, name, area }) => (
          <TickRow
            key={id}
            id={id}
            name={name}
            note={area}
            isTicked={chosen.includes(id)}
            onTick={(on) => {
              onTick(id, on);
            }}
            isLookedAt={id === lookedAtId}
            onLook={onLook}
            className="border-t border-default first:border-t-0"
          />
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
