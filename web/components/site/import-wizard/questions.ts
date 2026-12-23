import type { Choice } from "@solarlayout/ui/site/import-wizard";
import type {
  SiteMapOutline,
  SiteMapPreview,
} from "@solarlayout/ui/site/site-map";
import { fill, plural } from "@/application/projects/view";
import { fixesOf } from "@/application/site/fixes";
import { formatArea, formatLength } from "@/application/site/view";
import {
  confirmMatch,
  markAsNew,
  markShapes,
  resolveDefect,
} from "@/components/site/actions";
import { messages } from "@/lib/messages";
import type { Change } from "../use-changes";
import { nameOf, type Wizard } from "./stage";

const q = messages.site.wizard.question;
const fixWords = messages.site.review.fix;
const percent = new Intl.NumberFormat("en-IN", { style: "percent" });

/** What the map calls a plot or obstacle as the site has it now. */
export const revisionLabel = ({ from }: Pick<Wizard, "from">) =>
  from ? fill(q.match.current, { revision: from.number }) : "";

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
  /** The shapes that the answers are about, where each is about its own. */
  pieces?: string[];
  /** What the map calls the shape while it is asked about. */
  label?: string;
  answers: [Answer, ...Answer[]];
  outlines?: readonly SiteMapOutline[];
  /** The plot or obstacle that another shape may be chosen for. */
  matchOf?: string;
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

/** Whether a shape of the new file is still a plot or obstacle of the site. */
export function matchQuestion(w: Wizard, id: string): Asked | undefined {
  const match = w.facts[id]?.match;
  const current = match && w.land[match.id];
  if (!match || !current) return undefined;
  const place = Number(id);
  const { name } = current;
  const outlines: SiteMapOutline[] = [
    {
      geometry: current.geometry,
      label: revisionLabel(w),
      look: "current",
    },
  ];
  // The pieces that the user accepted all stay: 1 of them keeps the plot's name.
  const pieces = (
    w.draft.splitPlots.find((it) => it.id === match.id)?.pieces ?? []
  ).filter((it) => it.mark === "plot");
  const [first, ...others] = pieces.map((piece, i): Answer => {
    const label = nameOf(w.byId.get(String(piece.place)), String(piece.place));
    const area = formatArea(piece.area);
    return {
      id: `piece-${String(piece.place)}`,
      label,
      detail: i === 0 ? fill(q.split.larger, { area }) : area,
      action: fill(q.split.action, { name: label }),
      change: (version) =>
        confirmMatch({
          ...w.ref,
          version,
          place: piece.place,
          id: match.id,
        }),
    };
  });
  if (first && others.length > 0)
    return {
      title: fill(plural(pieces.length, q.split.title), { name }),
      body: fill(plural(pieces.length, q.split.body), { name }),
      answers: [first, ...others],
      pieces: pieces.map((it) => String(it.place)),
      outlines,
    };
  const no = q.match.no[current.use];
  const yes = fill(q.match.yes, { name });
  return {
    title: fill(q.match.title, { name }),
    body:
      match.distance === undefined
        ? fill(q.match.overlap, { overlap: percent.format(match.overlap ?? 0) })
        : fill(q.match.distance, { distance: formatLength(match.distance) }),
    answers: [
      {
        id: "yes",
        label: yes,
        detail: q.match.corrected,
        action: yes,
        change: (version) =>
          confirmMatch({ ...w.ref, version, place, id: match.id }),
      },
      {
        id: "no",
        label: no,
        detail: match.ifNew && fill(q.match.ifNew[match.ifNew], { name }),
        action: no,
        change: (version) => markAsNew({ ...w.ref, version, place }),
      },
    ],
    outlines,
    label: q.match.new,
    matchOf: match.id,
  };
}
