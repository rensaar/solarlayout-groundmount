"use client";

import { Undo2 } from "lucide-react";
import { Button, Icon } from "@rensaar/ui";
import { fill } from "../../lib/words";
import type { SiteSetback } from "../site-map";
import { formatSetback } from "../size";
import { FactField } from "./FactField";
import type { FactLimit } from "./obstacle-facts";
import { ShapeProblem } from "./ShapeProblem";
import type { SetbackWords } from "./words";

export interface SetbackFieldProps {
  words: SetbackWords;
  /** Whose it is, which says what applies when it is taken away. */
  of: keyof SetbackWords["details"]["setback"]["of"];
  setback: SiteSetback;
  limit: FactLimit;
  /** How it is measured, where the number alone leaves it open. */
  help?: string;
  /** A new distance in metres, or undefined to take away the one that was given. The answer says whether the draft has it. */
  onChange: (distance: number | undefined) => void | Promise<boolean>;
}

/**
 * The setback of a plot or an obstacle, or the 1 of the site for all plots.
 * One that a person gave says what applies without it, with the way back, and
 * the API can ask to check it.
 */
export function SetbackField({
  words,
  of,
  setback: { distance, from, withoutOwn, toCheck = false },
  limit,
  help,
  onChange,
}: SetbackFieldProps) {
  const { setback } = words.details;
  const say = setback.of[of];
  const isGiven = from === (of === "site" ? "site" : "own");
  const instead = { value: formatSetback(withoutOwn) };
  return (
    <div className="grid gap-1">
      <FactField
        label={say.label}
        help={help}
        unit="m"
        limit={limit}
        value={distance}
        mixed={false}
        onAccept={onChange}
        words={words}
      />
      {toCheck ? (
        <ShapeProblem kind="to-check" role="status">
          {setback.toCheck}
        </ShapeProblem>
      ) : null}
      {isGiven ? (
        <div className="flex flex-wrap items-center justify-between gap-x-3 text-sm text-muted">
          <p>{fill(say.instead, instead)}</p>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              void onChange(undefined);
            }}
          >
            <Icon icon={Undo2} />
            {fill(setback.use, instead)}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
