import type { Choice } from "@solarlayout/ui/site/import-wizard";
import type { SiteMapOutline, SiteShape } from "@solarlayout/ui/site/site-map";
import { fill } from "@/application/projects/view";
import type { Overlap, OverlapAnswer, OverlapAnswers } from "@/domain/site";
import { messages } from "@/lib/messages";
import { otherOf } from "./overlaps";
import { formatArea } from "./view";

// What the user reads and sees for 2 plots that overlap. The backend says
// which answers there are, in which order, and what each of them gives.

const words = messages.site.wizard.overlap;

/** A title longer than this takes more than 2 lines of the panel. */
const LONG = 56;

/** An answer to choose, with what it does. */
export interface OverlapChoice extends Choice {
  answer: OverlapAnswer;
}
type Choices = readonly [OverlapChoice, ...OverlapChoice[]];

export interface OverlapScreen {
  title: string;
  body: string;
  /** Absent while the answers are read. */
  choices?: Choices;
}

export interface OverlapQuestion extends OverlapScreen {
  /** The answer that applies now, when there is one. */
  start?: string;
  /** Leaving a plot out has its own screen when there is something better. */
  leaveOut?: OverlapScreen & { link: string; choices: Choices };
}

const idOf = ({ kind, place }: OverlapAnswer) => `${kind}-${place}`;

/** Something to choose from, or undefined. */
const some = (choices: OverlapChoice[]): Choices | undefined => {
  const [first, ...others] = choices;
  return first && [first, ...others];
};

/**
 * The question about an [overlap], from its [answers] once they are read.
 * [others] are all overlaps of the draft.
 */
export function overlapQuestion({
  overlap,
  others,
  answers,
  nameOf,
}: {
  overlap: Overlap;
  others: readonly Overlap[];
  answers?: OverlapAnswers;
  nameOf: (place: number) => string;
}): OverlapQuestion {
  const [one, other] = overlap.places;
  const pair = { one: nameOf(one), other: nameOf(other) };
  const all = answers?.answers ?? [];
  const keeps = all.filter((it) => it.kind === "keep");
  const leaves = all.filter((it) => it.kind === "leave-out");
  const isNeither = answers ? keeps.length === 0 : overlap.canKeep.length === 0;
  const inner = keeps.flatMap((it) => it.gone)[0];
  // A plot can also lose the rest of its land to a third one.
  const isInside =
    inner !== undefined &&
    !others.some(
      (it) =>
        it.places.includes(inner) &&
        !it.places.includes(otherOf(overlap, inner)) &&
        it.keptBy !== undefined &&
        it.keptBy !== inner,
    );
  const inside = isInside && {
    inner: nameOf(inner),
    outer: nameOf(otherOf(overlap, inner)),
  };
  const full = inside
    ? fill(words.title.inside, inside)
    : fill(isNeither ? words.title.cross : words.title.overlap, pair);
  const isLong = full.length > LONG;

  const choiceOf = (answer: OverlapAnswer): OverlapChoice => {
    const id = idOf(answer);
    const name = nameOf(answer.place);
    const otherPlace = otherOf(overlap, answer.place);
    const otherName = nameOf(otherPlace);
    const [first] = answer.plots;
    const said = (() => {
      switch (answer.kind) {
        case "keep": {
          const left = answer.plots.find((it) => it.place === otherPlace);
          return {
            label: fill(words.keep.label, { name }),
            detail: left
              ? fill(isLong ? words.keep.smallerShort : words.keep.smaller, {
                  other: otherName,
                  area: formatArea(left.area),
                })
              : fill(inside ? words.keep.inside : words.keep.gone, {
                  other: otherName,
                  name,
                }),
            action: isLong
              ? words.keep.actionShort
              : fill(words.keep.action, { name }),
          };
        }
        case "join":
          return {
            label: words.join.label,
            detail:
              first &&
              fill(words.join.detail, { name, area: formatArea(first.area) }),
            action: words.join.action,
          };
        case "leave-out":
          return {
            label: fill(words.leaveOut.label, { name }),
            detail:
              first &&
              fill(words.leaveOut.detail, {
                other: otherName,
                area: formatArea(first.area),
              }),
            action: isLong
              ? words.leaveOut.actionShort
              : fill(words.leaveOut.label, { name }),
          };
      }
    })();
    return answer.appliesNow
      ? { id, answer, ...said, detail: words.now, action: words.keepNow }
      : { id, answer, ...said };
  };

  const area = formatArea(answers?.area ?? overlap.area);
  const places = (answers?.land ?? overlap.land).length;
  const isStrip = overlap.state === "strip-fixed";
  const [cannot] = answers?.cannotKeep ?? [];
  const joined = all.length === 1 ? all[0]?.plots[0] : undefined;
  const body = [
    isStrip && overlap.keptBy !== undefined
      ? fill(words.body.strip, { area, keeper: nameOf(overlap.keptBy) })
      : inside
        ? fill(words.body.inside, { area, ...inside })
        : places > 1
          ? fill(words.body.places, { area, count: places })
          : fill(words.body.shared, { area }),
    isNeither
      ? words.body.neither
      : cannot !== undefined
        ? fill(words.body.cannot, {
            name: nameOf(cannot),
            other: nameOf(otherOf(overlap, cannot)),
          })
        : isStrip
          ? undefined
          : words.body.need,
    // With 1 answer there is nothing to choose, so the text says what it gives.
    joined && fill(words.body.together, { area: formatArea(joined.area) }),
    answers && leaves.length === 0 && isNeither
      ? words.body.newFile
      : undefined,
  ]
    .filter(Boolean)
    .join(" ");

  const apart = keeps.length > 0 ? some(leaves.map(choiceOf)) : undefined;
  return {
    title: isLong ? words.title.short : full,
    body,
    choices: some(
      all
        .filter((it) => apart === undefined || it.kind !== "leave-out")
        .map(choiceOf),
    ),
    start: all.filter((it) => it.appliesNow).map(idOf)[0],
    leaveOut: apart && {
      link: apart.length > 1 ? words.leaveOut.one : apart[0].label,
      title: apart.length > 1 ? words.title.leaveOut : apart[0].label,
      body: [words.body.leaveOut, apart.length === 1 && apart[0].detail]
        .filter(Boolean)
        .join(" "),
      choices: apart,
    },
  };
}

/** What the page says once the answer is in the draft. */
export function overlapSolved(
  { kind, place }: Pick<OverlapAnswer, "kind" | "place">,
  overlap: Pick<Overlap, "places">,
  nameOf: (place: number) => string,
): string {
  if (kind === "join") {
    const [one, other] = overlap.places;
    return fill(words.join.done, { one: nameOf(one), other: nameOf(other) });
  }
  return fill(kind === "keep" ? words.keep.done : words.leaveOut.done, {
    name: nameOf(place),
  });
}

/** The 2 plots on the map as an [answer] leaves them, with what goes away and the land that they shared. */
export function overlapOnMap(
  shapes: readonly SiteShape[],
  answer: OverlapAnswer,
  { land, area, places }: Pick<OverlapAnswers, "land" | "area" | "places">,
): {
  shapes: SiteShape[];
  selectedIds: string[];
  outlines: SiteMapOutline[];
} {
  const { kind, place } = answer;
  const mine = new Set(places.map(String));
  const after = new Map(
    answer.plots.map((it) => [String(it.place ?? place), it]),
  );
  const kept = kind === "leave-out" ? otherOf({ places }, place) : place;
  const isOut = (id: string) => kind !== "join" && !after.has(id);
  const shared = kind === "keep" ? land : [];
  return {
    shapes: shapes.flatMap((shape): SiteShape[] => {
      if (!mine.has(shape.id)) return [shape];
      const now = after.get(shape.id);
      // It is part of the joined plot, not left out.
      if (!now && kind === "join") return [];
      const plain = { ...shape, statuses: undefined, defect: undefined };
      return [
        now
          ? { ...plain, geometry: now.geometry, area: now.area.value }
          : // Its outline says its name.
            { ...plain, use: "left-out", label: "" },
      ];
    }),
    selectedIds: [String(kept)],
    outlines: [
      ...shapes
        .filter((it) => mine.has(it.id))
        .map(({ id, name, geometry }): SiteMapOutline => ({
          geometry,
          label: isOut(id) ? fill(words.leaveOut.onMap, { name }) : "",
          look: "gone",
        })),
      ...shared.map((geometry): SiteMapOutline => ({
        geometry,
        // The API gives the size of all places together.
        label: shared.length === 1 ? formatArea(area) : "",
        look: "shared",
      })),
    ],
  };
}
