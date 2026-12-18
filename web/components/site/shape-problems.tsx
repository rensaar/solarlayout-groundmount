"use client";

import { OtherDefect, RepairDone, type SiteShape } from "@rensaar/ui";
import type { Defect, DraftShape } from "@/domain/site";
import { siteLabels } from "./site-labels";
import { undoRepair, type ReviewStep } from "@/app/(app)/projects/site-actions";

type Change = (...steps: ((version: number) => Promise<ReviewStep>)[]) => void;

/**
 * What needs attention on 1 shape: each repair, which can be undone, and each
 * defect that can only be left out. The backend says which there are.
 */
const labels = siteLabels();

export function ShapeProblems({
  shape,
  facts,
  draft,
  onShow,
  onLeaveOut,
  change,
}: {
  shape: SiteShape;
  facts: DraftShape;
  draft: { projectId: string; importId: string };
  onShow: () => void;
  onLeaveOut: () => void;
  change: Change;
}) {
  const place = Number(shape.id);
  return shown(facts).map((defect) => {
    const key = `${defect.kind}-${defect.state}`;
    if (defect.kind === "other")
      return (
        <OtherDefect
          labels={labels}
          key={key}
          // TODO(DDD, review gaps): a loop in a hole names its limit, which
          // the API does not send yet; until then it reads as a defect that
          // cannot be fixed here.
          reason={
            defect.reason === "loop-in-a-hole" ? undefined : defect.reason
          }
          onShow={onShow}
          onLeaveOut={onLeaveOut}
        />
      );
    const kind = defect.kind;
    return (
      <RepairDone
        labels={labels}
        key={key}
        repair={repairOf(defect)}
        onShow={onShow}
        onUndo={() =>
          change((version) =>
            undoRepair({ ...draft, version, place, defect: kind }),
          )
        }
      />
    );
  });
}

/**
 * The defects this panel shows: each repair, and each open defect that can
 * only be left out.
 * TODO(DDD, review gaps): an open gap and a boundary that crosses itself
 * need the limits that repair by themselves and the parts' areas, which the
 * API does not send yet.
 */
export function shown(facts: DraftShape): Defect[] {
  return facts.defects.filter((it) =>
    it.kind === "other" ? it.state === "open" : it.state === "repaired",
  );
}

function repairOf(defect: Defect) {
  switch (defect.kind) {
    case "gap":
      return defect.gap
        ? { kind: "gap" as const, gap: defect.gap.value }
        : undefined;
    case "self-crossing":
      return defect.loop
        ? { kind: "loop" as const, area: defect.loop.value }
        : undefined;
    default:
      return { kind: "hole" as const };
  }
}
