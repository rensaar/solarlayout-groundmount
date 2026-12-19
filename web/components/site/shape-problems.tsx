"use client";

import {
  CrossingBoundary,
  JoinedPlot,
  OpenBoundary,
  OtherDefect,
  ProposedMatch,
  RepairDone,
} from "@solarlayout/ui/site/shape-details";
import type { SiteMapPreview, SiteShape } from "@solarlayout/ui/site/site-map";
import { fill } from "@/application/projects/view";
import { fixesOf, type Fix } from "@/application/site/fixes";
import { formatLength, type CurrentLand } from "@/application/site/view";
import type { DraftShape, Part } from "@/domain/site";
import {
  confirmMatch,
  markAsNew,
  resolveDefect,
  undoRepair,
  type ReviewStep,
} from "@/app/(app)/projects/site-actions";
import { messages } from "@/lib/messages";

type Change = (...steps: ((version: number) => Promise<ReviewStep>)[]) => void;

const f = messages.site.review.fix;

/**
 * What needs attention on 1 shape, and its answers: each defect, repair,
 * proposed match and joined plot the backend reports, with the commands that
 * answer them. The backend decides each answer; the page then reads the draft
 * again.
 */
export function ShapeProblems({
  shape,
  facts,
  parts,
  land,
  nameOf,
  draft,
  onShow,
  onLeaveOut,
  onMark,
  onPreview,
  onChooseMatch,
  onChangePoints,
  change,
}: {
  shape: SiteShape;
  facts: DraftShape;
  parts: readonly Part[];
  /** The plots and obstacles of the revision the draft started from, by ID. */
  land: Record<string, CurrentLand>;
  /** A shape's name, by its id on the map. */
  nameOf: (id: string) => string;
  draft: { projectId: string; importId: string };
  onShow: () => void;
  onLeaveOut: () => void;
  onMark: (use: "plot") => void;
  /** What a fix would do, drawn on the map, or nothing. */
  onPreview: (preview?: SiteMapPreview) => void;
  /** Choose another shape for this plot or obstacle. */
  onChooseMatch: (land: string) => void;
  /** Choose again the points that make this joined plot. */
  onChangePoints: (points: string[]) => void;
  change: Change;
}) {
  const place = Number(shape.id);
  const at = { ...draft, place };

  function render(fix: Fix, key: string) {
    switch (fix.kind) {
      case "open-boundary":
        return (
          <OpenBoundary
            key={key}
            words={messages.site}
            gap={fix.gap}
            limit={fix.limit}
            undone={fix.undone}
            onShow={onShow}
            onPreview={(on) =>
              onPreview(on ? closingOf(shape, fix.gap) : undefined)
            }
            onClose={() =>
              change((version) =>
                resolveDefect({
                  ...at,
                  version,
                  how: { closeWithStraightLine: true },
                }),
              )
            }
            onLeaveOut={onLeaveOut}
          />
        );
      case "crossing":
        return (
          <CrossingBoundary
            key={key}
            words={messages.site}
            parts={[
              { id: String(fix.parts[0].index), ...fix.parts[0] },
              { id: String(fix.parts[1].index), ...fix.parts[1] },
            ]}
            limit={fix.limit}
            undone={fix.undone}
            onChoose={(id) => onPreview(keepingOf(shape, fix, parts, id))}
            onShow={onShow}
            onKeep={(id) =>
              change((version) =>
                resolveDefect({
                  ...at,
                  version,
                  how: { keepPart: Number(id) },
                }),
              )
            }
            onLeaveOut={onLeaveOut}
          />
        );
      case "repair-done":
        return (
          <RepairDone
            key={key}
            words={messages.site}
            repair={
              fix.repair ??
              (fix.defect === "crossing-hole" ? { kind: "hole" } : undefined)
            }
            onShow={onShow}
            onUndo={() =>
              change((version) =>
                undoRepair({ ...at, version, defect: fix.defect }),
              )
            }
          >
            {fix.repair === undefined && fix.defect === "self-crossing"
              ? f.keptPart
              : undefined}
          </RepairDone>
        );
      case "other":
        return fix.reason === "loop-in-a-hole" ? (
          <OtherDefect
            key={key}
            words={messages.site}
            reason={fix.reason}
            limit={fix.limit}
            onShow={onShow}
            onLeaveOut={onLeaveOut}
          />
        ) : (
          <OtherDefect
            key={key}
            words={messages.site}
            reason={fix.reason}
            onShow={onShow}
            onLeaveOut={onLeaveOut}
          />
        );
      case "proposed-match": {
        const landId = fix.land;
        const current = land[landId]?.name ?? "";
        const answers = {
          onConfirm: () =>
            change((version) => confirmMatch({ ...at, version, id: landId })),
          onChooseAnother: () => onChooseMatch(landId),
          onMarkAsNew: () => change((version) => markAsNew({ ...at, version })),
        };
        return (
          <ProposedMatch
            key={key}
            words={messages.site}
            current={current}
            overlap={fix.overlap}
            distance={fix.distance}
            {...answers}
          />
        );
      }
      case "joined-plot":
        return (
          <JoinedPlot
            key={key}
            words={messages.site}
            first={nameOf(String(fix.first))}
            last={nameOf(String(fix.last))}
            closing={fix.closing}
            onAccept={() => onMark("plot")}
            onChangePoints={() => onChangePoints(facts.joinedFrom.map(String))}
            onLeaveOut={onLeaveOut}
          />
        );
    }
  }

  return fixesOf(facts, parts).map((fix, index) =>
    render(fix, `${fix.kind}-${String(index)}`),
  );
}

/** Whether a shape has anything for the panel to show. */
export function hasProblems(facts: DraftShape, parts: readonly Part[]) {
  return fixesOf(facts, parts).length > 0;
}

// The straight line that would close an open boundary: from its last point
// back to its first.
function closingOf(shape: SiteShape, gap: number): SiteMapPreview | undefined {
  const { geometry } = shape;
  if (geometry.type !== "LineString") return undefined;
  const first = geometry.coordinates[0];
  const last = geometry.coordinates.at(-1);
  if (first === undefined || last === undefined) return undefined;
  return {
    shape: shape.id,
    closing: { type: "LineString", coordinates: [last, first] },
    label: fill(f.closingPreview, {
      gap: formatLength({ value: gap, unit: "m" }),
    }),
  };
}

// The part that would be kept, and the part that would be removed.
function keepingOf(
  shape: SiteShape,
  fix: Extract<Fix, { kind: "crossing" }>,
  parts: readonly Part[],
  id: string,
): SiteMapPreview | undefined {
  const kept = fix.parts.find((it) => String(it.index) === id);
  const dropped = fix.parts.find((it) => String(it.index) !== id);
  const keep = kept && parts[kept.index];
  const drop = dropped && parts[dropped.index];
  if (!kept || !dropped || !keep || !drop) return undefined;
  return {
    shape: shape.id,
    keep: {
      geometry: keep.geometry,
      label: fill(f.keepPreview, { part: kept.letter }),
    },
    drop: {
      geometry: drop.geometry,
      label: fill(f.dropPreview, { part: dropped.letter }),
    },
  };
}
