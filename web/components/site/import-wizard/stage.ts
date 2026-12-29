import { useState, type ReactNode } from "react";
import type { StepAction } from "@solarlayout/ui/site/import-wizard";
import type { FactLimits } from "@solarlayout/ui/site/shape-details";
import type { SiteMapProps, SiteShape } from "@solarlayout/ui/site/site-map";
import { fill } from "@/application/projects/view";
import type { StepId } from "@/application/site/wizard";
import {
  type CurrentLand,
  formatArea,
  formatLength,
  type Review,
} from "@/application/site/view";
import { messages } from "@/lib/messages";
import type { useChanges } from "../use-changes";
import type { useReview } from "../use-review";
import type { TickUndo } from "./use-ticks";

/** 1 screen of the wizard: its panel, and what the map shows beside it. */
export interface Stage {
  /** Names the screen, so that a new one gets the focus. */
  screen: string;
  panel: ReactNode;
  /** The way on, for a screen that has it in the bar. */
  primary?: StepAction;
  map?: Partial<SiteMapProps>;
  /** The map shows a problem up close, which needs the room on a phone. */
  closeUp?: boolean;
  /** On a phone the panel has the whole screen, until the person moves it down. */
  covers?: boolean;
  onCoversChange?: (covers: boolean) => void;
  /** The ticks of this screen that are not saved yet. Undo takes them back first. */
  ticks?: TickUndo;
  /** The shapes that the map flies to when the screen opens. */
  focus?: readonly string[];
}

/** What every step works with: the draft as it is now, and how to change it. */
export interface Wizard extends Omit<
  ReturnType<typeof useReview>,
  "reread" | "shapes"
> {
  /** The file's shapes, without the obstacles that were added by hand. */
  shapes: readonly SiteShape[];
  /** The obstacles that were added by hand and are on the new land. */
  byHand: readonly SiteShape[];
  /** The shapes as the map draws them: a problem shows only where it counts. */
  onMap: readonly SiteShape[];
  land: Record<string, CurrentLand>;
  from: Review["from"];
  /** What the facts of an obstacle may be. */
  limits: FactLimits;
  /** The file corrects the site's own land: it has 1 screen, and no steps. */
  corrected: boolean;
  /** Names the draft for a change. Its version is the change's. */
  ref: { projectId: string; importId: string };
  pending: boolean;
  change: ReturnType<typeof useChanges>["change"];
  /** Says what happened in a toast. Its Undo takes back the draft's last change, or this 1 step on the ticks of the screen. */
  say: (text: string, undo: "last" | object) => void;
  /** Goes to a step, or on to the first that is not finished. */
  go: (step?: StepId) => void;
}

/** What a shape is called: its name, or its number in the file. */
export const nameOf = (shape: SiteShape | undefined, id: string) =>
  shape?.name ||
  fill(messages.site.wizard.question.unnamed, { number: Number(id) });

/**
 * A choice on the screen that the draft does not have yet. It starts again
 * from [start] when [key] changes, such as with each new version of the draft.
 */
export function useChoice<T>(key: string | number, start: T) {
  const [held, setHeld] = useState<{ key: string | number; value: T }>();
  const value = held?.key === key ? held.value : start;
  return [value, (next: T) => setHeld({ key, value: next })] as const;
}

/** A shape's area, or its length where its boundary is open or it is a line. */
export const sizeOf = ({ area, length }: SiteShape) =>
  area !== undefined
    ? formatArea({ value: area, unit: "m2" })
    : length !== undefined
      ? formatLength({ value: length, unit: "m" })
      : undefined;
