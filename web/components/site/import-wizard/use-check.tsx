import { type RefObject, useMemo, useState } from "react";
import {
  type CheckNoticeKind,
  CheckStep,
  type MadeRepair,
} from "@solarlayout/ui/site/import-wizard";
import type { SiteMapHandle, SiteMapView } from "@solarlayout/ui/site/site-map";
import { fill, plural } from "@/application/projects/view";
import { fixesOf } from "@/application/site/fixes";
import { removedIds, withChanges } from "@/application/site/shapes";
import { formatArea, formatLength } from "@/application/site/view";
import { undoRepair } from "@/app/(app)/projects/site-actions";
import { messages } from "@/lib/messages";
import { nameOf, type Stage, type Wizard } from "./stage";

const words = messages.site;
const { check, boundary } = words.wizard;

/** The last step: the site as confirming makes it. */
export function useCheck(
  w: Wizard,
  {
    map,
    onConfirm,
    onObstacles,
  }: {
    map: RefObject<SiteMapHandle | null>;
    onConfirm: () => void;
    onObstacles: (what: "list" | "mark" | { id: string }) => void;
  },
): Stage {
  const { draft, shapes, facts, changes, land, from } = w;
  const [view, setView] = useState<SiteMapView>(from ? "changes" : "use");
  const mapShapes = useMemo(
    () => (view === "changes" ? withChanges(shapes, changes, land) : shapes),
    [view, shapes, changes, land],
  );
  const repairs = useMemo(() => repairsOf({ shapes, facts }), [shapes, facts]);
  const used = shapes.filter((it) => it.use === "plot").map((it) => it.id);
  const count = (kind: string) =>
    draft.readiness.notices.find((it) => it.kind === kind)?.count ?? 0;
  const notices = [
    { kind: "removed" as const, count: count("removed") },
    { kind: "split-plot" as const, count: count("split-plot") },
    { kind: "overlap" as const, count: draft.overlaps.length },
    { kind: "line-to-check" as const, count: draft.linesToCheck.length },
    { kind: "left-out" as const, count: draft.marked.leftOut },
  ].filter((it) => it.count > 0);

  function show(kind: CheckNoticeKind) {
    switch (kind) {
      case "removed":
        setView("changes");
        return map.current?.zoomTo(removedIds(changes));
      case "split-plot":
        return w.go("boundary");
      case "overlap":
        return map.current?.zoomTo(
          draft.overlaps.flatMap((it) => it.places.map(String)),
        );
      case "line-to-check": {
        const [line, ...others] = draft.linesToCheck;
        return onObstacles(
          line !== undefined && others.length === 0
            ? { id: String(line) }
            : "list",
        );
      }
      case "left-out":
        return onObstacles("mark");
    }
  }

  return {
    screen: "check",
    focus: used,
    panel: (
      <CheckStep
        words={words}
        nextRevision={draft.nextRevision ?? 1}
        area={draft.areaOfPlots && formatArea(draft.areaOfPlots)}
        areaNote={
          from &&
          fill(boundary.revisionArea, {
            revision: from.number,
            area: formatArea(from.area),
          })
        }
        counts={draft.marked}
        changes={from && draft.changes}
        blockers={draft.readiness.blockers.flatMap(({ kind, count }) =>
          kind === "no-type" || kind === "no-height" ? [{ kind, count }] : [],
        )}
        onBlocker={() => onObstacles("list")}
        notices={notices}
        onNotice={show}
        notShown={
          draft.notShown.length > 0
            ? plural(draft.notShown.length, words.summary.hidden)
            : undefined
        }
        repairs={repairs}
        onRepair={(id) => map.current?.zoomTo([placeOf(id)])}
        onUndoRepair={(id) =>
          w.change((version) =>
            undoRepair({
              ...w.ref,
              version,
              place: Number(placeOf(id)),
              defect: id.slice(id.indexOf(":") + 1),
            }),
          )
        }
        onBack={() =>
          w.go(draft.progress?.questionsAnswered ? "questions" : "obstacles")
        }
        onConfirm={onConfirm}
        pending={w.pending}
      />
    ),
    map: {
      shapes: mapShapes,
      ...(from ? { view, onViewChange: setView } : {}),
    },
  };
}

const placeOf = (id: string) => id.slice(0, id.indexOf(":"));

/** What the import repaired by itself in the shapes that the site gets. */
function repairsOf(w: Pick<Wizard, "shapes" | "facts">): MadeRepair[] {
  return w.shapes.flatMap((shape) => {
    const facts = w.facts[shape.id];
    if (!facts || (shape.use !== "plot" && shape.use !== "obstacle")) return [];
    const made = facts.defects.filter((it) => it.state === "repaired");
    const name = nameOf(shape, shape.id);
    return fixesOf({ ...facts, defects: made }).flatMap((fix) =>
      fix.kind === "repair-done"
        ? [
            {
              id: `${shape.id}:${fix.defect}`,
              text:
                fix.repair?.kind === "gap"
                  ? fill(check.repairs.gap, {
                      name,
                      gap: formatLength({ value: fix.repair.gap, unit: "m" }),
                    })
                  : fix.repair?.kind === "loop"
                    ? fill(check.repairs.loop, {
                        name,
                        area: squareMetres(fix.repair.area),
                      })
                    : fill(check.repairs.hole, { name }),
            },
          ]
        : [],
    );
  });
}

// A loop removed without asking is far below a hectare.
const small = new Intl.NumberFormat("en-IN", { maximumSignificantDigits: 2 });
const squareMetres = (value: number) => `${small.format(value)} m²`;
