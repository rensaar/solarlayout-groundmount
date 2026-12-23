import type { Choice } from "@solarlayout/ui/site/import-wizard";
import type { SiteMapPreview } from "@solarlayout/ui/site/site-map";
import { fill } from "@/application/projects/view";
import { fixesOf } from "@/application/site/fixes";
import { formatArea, formatLength } from "@/application/site/view";
import { markShapes, resolveDefect } from "@/components/site/actions";
import { messages } from "@/lib/messages";
import type { Change } from "../use-changes";
import { nameOf, type Wizard } from "./stage";

const q = messages.site.wizard.question;
const fixWords = messages.site.review.fix;

/** What the map calls a plot or obstacle as the site has it now. */
export const revisionLabel = ({ from }: Pick<Wizard, "from">) =>
  from
    ? fill(messages.site.wizard.boundary.current, { revision: from.number })
    : "";

/** 1 answer: what it is called, what it does, and how it looks on the map. */
export interface Answer extends Choice {
  change: Change;
  preview?: SiteMapPreview;
}

/** A question about 1 shape, with the best answer first. */
export interface Asked {
  title: string;
  body: string;
  /** The body where the title does not name the shape: in the first step. */
  first?: string;
  answers: [Answer, ...Answer[]];
}

/** What is wrong with a shape, and how it can be resolved. Undefined once nothing is. */
export function defectQuestion(w: Wizard, id: string): Asked | undefined {
  const facts = w.facts[id];
  const shape = w.byId.get(id);
  if (!facts || !shape) return undefined;
  const place = Number(id);
  const name = nameOf(shape, id);
  const parts = w.parts[id] ?? [];
  const leaveOut: Answer = {
    id: "leave-out",
    label: fill(q.leaveOut.label, { name }),
    action: fill(q.leaveOut.label, { name }),
    detail:
      q.leaveOut[
        facts.mark === "plot" || facts.mark === "obstacle" ? facts.mark : "area"
      ],
    change: (version) =>
      markShapes({
        ...w.ref,
        version,
        selection: { places: [place] },
        mark: "left-out",
      }),
  };

  for (const fix of fixesOf(facts, parts)) {
    if (fix.kind === "open-boundary") {
      const gap = formatLength({ value: fix.gap, unit: "m" });
      const limit = formatLength({ value: fix.limit, unit: "m" });
      const { geometry } = shape;
      const first =
        geometry.type === "LineString" ? geometry.coordinates[0] : undefined;
      const last =
        geometry.type === "LineString"
          ? geometry.coordinates.at(-1)
          : undefined;
      return {
        title: fill(q.open.title, { name }),
        body: fill(fix.undone ? q.open.undone : q.open.body, {
          name,
          gap,
          limit,
        }),
        answers: [
          {
            id: "close",
            label: q.open.close,
            detail: gap,
            action: q.open.action,
            change: (version) =>
              resolveDefect({
                ...w.ref,
                version,
                place,
                how: { closeWithStraightLine: true },
              }),
            ...(first && last
              ? {
                  preview: {
                    shape: id,
                    closing: {
                      type: "LineString" as const,
                      coordinates: [last, first],
                    },
                    label: fill(fixWords.closingPreview, { gap }),
                  },
                }
              : {}),
          },
          leaveOut,
        ],
      };
    }
    if (fix.kind === "crossing") {
      const keep = (index: 0 | 1): Answer => {
        const kept = fix.parts[index];
        const dropped = fix.parts[index === 0 ? 1 : 0];
        const [keeps, drops] = [parts[kept.index], parts[dropped.index]];
        const area = formatArea({ value: kept.area, unit: "m2" });
        const label = fill(q.crossing.keep, { part: kept.letter });
        return {
          id: `part-${kept.letter}`,
          label,
          action: label,
          // The API sends the larger part first.
          detail: index === 0 ? fill(q.crossing.larger, { area }) : area,
          change: (version) =>
            resolveDefect({
              ...w.ref,
              version,
              place,
              how: { keepPart: kept.index },
            }),
          ...(keeps && drops
            ? {
                preview: {
                  shape: id,
                  keep: {
                    geometry: keeps.geometry,
                    label: kept.letter,
                  },
                  drop: {
                    geometry: drops.geometry,
                    label: dropped.letter,
                  },
                },
              }
            : {}),
        };
      };
      return {
        title: fill(q.crossing.title, { name }),
        body: fill(q.crossing.body, { name }),
        ...(facts.mark === "plot"
          ? {}
          : { first: fill(q.crossing.area, { name }) }),
        answers: [keep(0), keep(1), leaveOut],
      };
    }
    if (fix.kind === "other") {
      const { reason } = q.other;
      const why =
        fix.reason === "loop-in-a-hole"
          ? fix.limit === undefined
            ? reason.noArea
            : fill(reason.loopInAHole, {
                limit: formatArea({ value: fix.limit, unit: "m2" }),
              })
          : fix.reason === "too-few-corners"
            ? reason.tooFewCorners
            : fix.reason === "hole-cannot-be-cut"
              ? reason.holeCannotBeCut
              : fix.reason === "hole-cut-undone"
                ? reason.holeCutUndone
                : reason.unknown;
      return {
        title: fill(q.other.title, { name }),
        body: `${why} ${q.other.fix}`,
        first: `${fill(q.other.first, { name })} ${why} ${q.other.fix}`,
        answers: [leaveOut],
      };
    }
  }
  return undefined;
}
