"use client";

import { fill, plural } from "../../lib/words";
import { StepPanel } from "./StepPanel";
import type { JoinPointsWords } from "./words";

export interface JoinPointsStepProps {
  words: JoinPointsWords;
  /** The points' names, in the order they are joined. */
  points: readonly string[];
  onJoin: () => void;
  onOther: () => void;
  onBack?: () => void;
  pending?: boolean;
}

/** Corner points that make a boundary, in their order, before they are joined. */
export function JoinPointsStep({
  words,
  points,
  onJoin,
  onOther,
  onBack,
  pending = false,
}: JoinPointsStepProps) {
  const say = words.wizard.choose.points;
  return (
    <StepPanel
      title={say.title}
      body={plural(points.length, say.body)}
      link={{ label: say.other, onClick: onOther }}
      back={onBack && { label: words.wizard.back, onClick: onBack }}
      primary={{ label: plural(points.length, say.action), onClick: onJoin }}
      pending={pending}
    >
      <ol aria-label={say.list} className="grid gap-2">
        {points.map((name, i) => (
          <li key={i} className="flex items-baseline gap-3">
            <span className="flex-1">
              {fill(say.corner, { number: String(i + 1) })}
            </span>
            <span className="min-w-0 truncate text-sm text-muted">{name}</span>
          </li>
        ))}
      </ol>
    </StepPanel>
  );
}
