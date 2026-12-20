"use client";

import { Info } from "lucide-react";
import { Checkbox, Icon } from "@rensaar/ui";
import { fill, plural } from "../../lib/words";
import { StepPanel } from "./StepPanel";
import { TotalArea } from "./TotalArea";
import { useWizardSize } from "./wizard-size";
import type { BoundaryWords } from "./words";

/** 1 outline that may be the site's boundary, as the API found it. */
export interface BoundaryOutline {
  number: number;
  /** Its name in the file, when it has one. */
  name?: string;
  /** Written out: "186.4 ha". */
  area: string;
  /** How many shapes it is joined from. 0 for 1 that the file draws whole. */
  joinedFrom: number;
  /** For a site that exists: the plot of its revision that this is. */
  match?: { name: string; piece: boolean; shapeChanged: boolean };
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
  /** What the chosen ones add up to, written out. */
  total: string;
  /** For a site that exists: its revision, and its area in a sentence. */
  revision?: { number: number; note?: string };
  /** The chosen ones are plots already, so the main button only goes on. */
  accepted: boolean;
  /** Accepting makes the person check obstacles and questions again. */
  rechecks?: boolean;
  onManually: () => void;
  /** Accept the chosen ones, or go on when they are plots already. */
  onNext: () => void;
  pending?: boolean;
}

/** Step 1: whether the outlines in the file are the person's land. */
export function BoundaryStep({
  words,
  outlines,
  chosen,
  onChosenChange,
  total,
  revision,
  accepted,
  rechecks = false,
  onManually,
  onNext,
  pending = false,
}: BoundaryStepProps) {
  const phone = useWizardSize() === "phone";
  const { boundary } = words.wizard;
  const matchWords = ({ match }: BoundaryOutline) =>
    match &&
    (match.piece
      ? fill(boundary.match.piece, { name: match.name })
      : match.shapeChanged
        ? boundary.match.changed
        : boundary.match.same);

  return (
    <StepPanel
      title={revision ? boundary.again.title : boundary.title}
      body={
        revision
          ? fill(boundary.again.body, { revision: String(revision.number) })
          : phone
            ? boundary.bodyShort
            : boundary.body
      }
      link={{ label: boundary.manually, onClick: onManually }}
      primary={{
        label:
          chosen.length === 0
            ? boundary.accept.none
            : plural(chosen.length, accepted ? boundary.keep : boundary.accept),
        disabled: chosen.length === 0,
        onClick: onNext,
      }}
      pending={pending}
    >
      <TotalArea
        label={plural(chosen.length, boundary.total)}
        area={total}
        note={revision?.note ?? (phone ? undefined : boundary.compare)}
      />
      <ul aria-label={boundary.list} className="grid">
        {outlines.map((outline) => (
          <li
            key={outline.number}
            className="flex min-h-touch min-w-0 items-center py-1 wrap-anywhere pointer-coarse:py-0"
          >
            <Checkbox
              checked={chosen.includes(outline.number)}
              description={[
                outline.area,
                matchWords(outline),
                outline.joinedFrom > 0
                  ? plural(outline.joinedFrom, words.outlines.joined)
                  : undefined,
              ]
                .filter(Boolean)
                .join(words.details.head.separator)}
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
          </li>
        ))}
      </ul>
      {rechecks && !accepted ? (
        <p role="status" className="flex items-start gap-2">
          <Icon icon={Info} className="mt-1 shrink-0 text-muted" />
          {boundary.recheck}
        </p>
      ) : null}
    </StepPanel>
  );
}
