"use client";

import { useState } from "react";
import { LocateFixed, Undo2 } from "lucide-react";
import { Button, Icon, Radio, RadioGroup } from "@rensaar/ui";
import { fill } from "../../lib/words";
import { formatArea, formatDistance, formatLength } from "../site-map/describe";
import { ShapeProblem } from "./ShapeProblem";
import type { FixWords } from "./words";

const percent = new Intl.NumberFormat("en-IN", {
  style: "percent",
  maximumFractionDigits: 0,
});

interface Worded {
  words: FixWords;
}

const Show = ({ words, onShow }: Worded & { onShow?: () => void }) =>
  onShow ? (
    <Button size="sm" onClick={onShow}>
      <Icon icon={LocateFixed} />
      {words.fix.show}
    </Button>
  ) : null;

const LeaveOut = ({
  words,
  onLeaveOut,
}: Worded & { onLeaveOut: () => void }) => (
  <Button variant="ghost" size="sm" onClick={onLeaveOut}>
    {words.details.leaveOut}
  </Button>
);

export interface OpenBoundaryProps extends Worded {
  /** How far apart its ends are, in metres. */
  gap: number;
  /** The widest gap, in metres, that the import closes by itself. */
  limit: number;
  /** A repair that closed it was undone: the words say that, not the limit. */
  undone?: boolean;
  /** Fly the map to the gap. */
  onShow?: () => void;
  /** The button is pointed at or focused: preview the closing edge on the map. */
  onPreview?: (on: boolean) => void;
  onClose: () => void;
  onLeaveOut: () => void;
}

/** A boundary that was never closed, and closing it. */
export function OpenBoundary({
  words,
  gap,
  limit,
  undone = false,
  onShow,
  onPreview,
  onClose,
  onLeaveOut,
}: OpenBoundaryProps) {
  const preview = (on: boolean) => () => onPreview?.(on);
  return (
    <ShapeProblem
      kind="defect"
      title={words.fix.openBoundary.title}
      actions={
        <>
          <Show words={words} onShow={onShow} />
          <Button
            variant="primary"
            size="sm"
            onPointerEnter={preview(true)}
            onPointerLeave={preview(false)}
            onFocus={preview(true)}
            onBlur={preview(false)}
            onClick={onClose}
          >
            {words.fix.openBoundary.action}
          </Button>
          <LeaveOut words={words} onLeaveOut={onLeaveOut} />
        </>
      }
    >
      {fill(words.fix.openBoundary[undone ? "undone" : "body"], {
        gap: formatLength(gap),
        limit: formatLength(limit),
      })}
    </ShapeProblem>
  );
}

/** One side of the place where a boundary crosses itself. */
export interface BoundaryPart {
  id: string;
  /** "A", as the map labels it. */
  letter: string;
  /** In square metres. */
  area: number;
}

export interface CrossingBoundaryProps extends Worded {
  /** Both parts, in any order. The larger is chosen first. */
  parts: readonly [BoundaryPart, BoundaryPart];
  /** The largest loop, in square metres, that the import removes by itself. */
  limit: number;
  /** A repair that removed the loop was undone: the words say that, not the limit. */
  undone?: boolean;
  /** The part chosen now, when the page draws it on the map. */
  chosenId?: string;
  onChoose?: (id: string) => void;
  onShow?: () => void;
  onKeep: (id: string) => void;
  onLeaveOut: () => void;
}

/** A boundary that crosses itself, and which part of it to keep. */
export function CrossingBoundary({
  words,
  parts,
  limit,
  undone = false,
  chosenId,
  onChoose,
  onShow,
  onKeep,
  onLeaveOut,
}: CrossingBoundaryProps) {
  const [larger, smaller] =
    parts[0].area >= parts[1].area ? parts : [parts[1], parts[0]];
  const [own, setOwn] = useState(larger.id);
  const chosen = parts.find((p) => p.id === (chosenId ?? own)) ?? larger;
  return (
    <ShapeProblem
      kind="defect"
      title={words.fix.crossing.title}
      choice={
        <RadioGroup
          label={<span className="sr-only">{words.fix.crossing.choice}</span>}
          value={chosen.id}
          onValueChange={(id) => {
            setOwn(id);
            onChoose?.(id);
          }}
        >
          {parts.map((part) => (
            <Radio
              key={part.id}
              value={part.id}
              description={
                part === larger ? words.fix.crossing.larger : undefined
              }
            >
              {fill(words.fix.crossing.keep, {
                part: part.letter,
                area: formatArea(part.area),
              })}
            </Radio>
          ))}
        </RadioGroup>
      }
      actions={
        <>
          <Show words={words} onShow={onShow} />
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              onKeep(chosen.id);
            }}
          >
            {fill(words.fix.crossing.action, { part: chosen.letter })}
          </Button>
          <LeaveOut words={words} onLeaveOut={onLeaveOut} />
        </>
      }
    >
      {fill(words.fix.crossing[undone ? "undone" : "body"], {
        area: formatArea(smaller.area),
        limit: formatArea(limit),
      })}
    </ShapeProblem>
  );
}

export interface RepairDoneProps extends Worded {
  /**
   * What was done: a gap closed (its width, in metres), a loop removed where
   * the boundary crossed itself (its area, in square metres), or a hole that
   * crossed the outer edge cut at the edge.
   */
  repair?:
    | { kind: "gap"; gap: number }
    | { kind: "loop"; area: number }
    | { kind: "hole" };
  /** Any other repair, in the app's own sentence: "Repaired: part A was kept." */
  children?: string;
  onShow?: () => void;
  onUndo: () => void;
}

/** A repair that was made, by the import or by the person, and undoing it. */
export function RepairDone({
  words,
  repair,
  children,
  onShow,
  onUndo,
}: RepairDoneProps) {
  return (
    <ShapeProblem
      kind="repair"
      actions={
        <>
          <Show words={words} onShow={onShow} />
          <Button variant="ghost" size="sm" onClick={onUndo}>
            <Icon icon={Undo2} />
            {words.fix.repairDone.undo}
          </Button>
        </>
      }
    >
      {repair?.kind === "gap"
        ? fill(words.fix.repairDone.gap, { gap: formatLength(repair.gap) })
        : repair?.kind === "loop"
          ? fill(words.fix.repairDone.loop, { area: formatArea(repair.area) })
          : repair?.kind === "hole"
            ? words.fix.repairDone.hole
            : children}
    </ShapeProblem>
  );
}

export interface ProposedMatchProps extends Worded {
  /** What it would replace on the current site: "Plot 2". */
  current: string;
  /** How much of it this shape covers, from 0 to 1: for an area. */
  overlap?: number;
  /**
   * For a line or a point, matched by distance in place of overlap: the
   * largest distance between the two shapes, in metres.
   */
  distance?: number;
  onConfirm: () => void;
  onChooseAnother: () => void;
  onMarkAsNew: () => void;
}

/** A shape that may be one the site already has. */
export function ProposedMatch({
  words,
  current,
  overlap = 0,
  distance,
  onConfirm,
  onChooseAnother,
  onMarkAsNew,
}: ProposedMatchProps) {
  return (
    <ShapeProblem
      kind="match"
      title={fill(words.fix.proposedMatch.title, { name: current })}
      actions={
        <>
          <Button variant="primary" size="sm" onClick={onConfirm}>
            {words.fix.proposedMatch.confirm}
          </Button>
          <Button size="sm" onClick={onChooseAnother}>
            {words.fix.proposedMatch.another}
          </Button>
          <Button variant="ghost" size="sm" onClick={onMarkAsNew}>
            {words.fix.proposedMatch.markAsNew}
          </Button>
        </>
      }
    >
      {distance === undefined
        ? fill(words.fix.proposedMatch.body, {
            name: current,
            overlap: percent.format(overlap),
          })
        : fill(words.fix.proposedMatch.bodyDistance, {
            name: current,
            distance: formatDistance(distance),
          })}
    </ShapeProblem>
  );
}

export interface ChoosingMatchProps extends Worded {
  /** What is being replaced: "Plot 2". */
  current: string;
  /** How the shapes are compared: by overlap (an area), or by distance (a line or a point). Default overlap. */
  by?: "overlap" | "distance";
  onCancel: () => void;
}

/** While another shape is being chosen, on the map or in the list. */
export function ChoosingMatch({
  words,
  current,
  by = "overlap",
  onCancel,
}: ChoosingMatchProps) {
  return (
    <ShapeProblem
      kind="match"
      title={fill(words.fix.choosingMatch.title, { name: current })}
      actions={
        <Button variant="ghost" size="sm" onClick={onCancel}>
          {words.fix.choosingMatch.cancel}
        </Button>
      }
    >
      {fill(
        words.fix.choosingMatch[by === "distance" ? "bodyDistance" : "body"],
        { name: current },
      )}
    </ShapeProblem>
  );
}

export interface JoinedPlotProps extends Worded {
  /** The first and the last point, in the file's order: "BP-01" and "BP-12". */
  first: string;
  last: string;
  /** From the last point back to the first, in metres. */
  closing: number;
  onAccept: () => void;
  onChangePoints: () => void;
  onLeaveOut: () => void;
}

/** A plot made by joining points, until the person accepts it. */
export function JoinedPlot({
  words,
  first,
  last,
  closing,
  onAccept,
  onChangePoints,
  onLeaveOut,
}: JoinedPlotProps) {
  return (
    <ShapeProblem
      kind="to-check"
      title={words.fix.joinedPlot.title}
      actions={
        <>
          <Button variant="primary" size="sm" onClick={onAccept}>
            {words.fix.joinedPlot.accept}
          </Button>
          <Button size="sm" onClick={onChangePoints}>
            {words.fix.joinedPlot.change}
          </Button>
          <Button variant="ghost" size="sm" onClick={onLeaveOut}>
            {words.fix.joinedPlot.leaveOut}
          </Button>
        </>
      }
    >
      {fill(words.fix.joinedPlot.body, {
        first,
        last,
        closing: formatLength(closing),
      })}
    </ShapeProblem>
  );
}

/** Why a defect of the kind "other" cannot be fixed here. */
type OtherDefectReason =
  | "too-few-corners"
  | "hole-cannot-be-cut"
  | "hole-cut-undone"
  | "loop-in-a-hole";

const REASON = {
  "too-few-corners": "tooFewCorners",
  "hole-cannot-be-cut": "holeCannotBeCut",
  "hole-cut-undone": "holeCutUndone",
} as const;

interface OtherDefectActions extends Worded {
  /** Fly the map to the shape. */
  onShow?: () => void;
  onLeaveOut: () => void;
}

export type OtherDefectProps = OtherDefectActions &
  (
    | {
        /** Why, when the app knows. Without one, it says the defect can't be fixed here. */
        reason?: Exclude<OtherDefectReason, "loop-in-a-hole">;
        limit?: never;
      }
    | {
        reason: "loop-in-a-hole";
        /**
         * The largest loop in a hole, in square metres, that the import
         * removes by itself, as the API sends it. Without one, the hole's
         * edge encloses no area. Never fill one in.
         */
        limit?: number;
      }
  );

/**
 * A defect that can't be repaired here: the only fix is to leave the shape
 * out. Give `ShapeDetails` `marks={[]}` while it is open.
 */
export function OtherDefect({
  words,
  reason,
  limit,
  onShow,
  onLeaveOut,
}: OtherDefectProps) {
  const { other } = words.fix;
  const said =
    reason !== "loop-in-a-hole"
      ? other[reason ? REASON[reason] : "unknown"]
      : // With no limit from the API, the hole's edge encloses no area.
        limit === undefined
        ? other.loopInAHole.noArea
        : {
            title: other.loopInAHole.title,
            body: fill(other.loopInAHole.body, { limit: formatArea(limit) }),
          };
  return (
    <ShapeProblem
      kind="defect"
      title={said.title}
      actions={
        <>
          <Show words={words} onShow={onShow} />
          <LeaveOut words={words} onLeaveOut={onLeaveOut} />
        </>
      }
    >
      {said.body}
    </ShapeProblem>
  );
}
