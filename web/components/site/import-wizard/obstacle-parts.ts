import type { ObstacleGroup } from "@solarlayout/ui/site/import-wizard";
import type { ShapeCardAction } from "@solarlayout/ui/site/shape-card";
import { formatSetback } from "@solarlayout/ui/site/size";
import { groupsOf as inGroups } from "@solarlayout/ui/site/edit-site";
import type { SiteShape, VoltageToCheck } from "@solarlayout/ui/site/site-map";
import { fill, plural } from "@/application/projects/view";
import type { SiteChange } from "@/domain/site";
import { messages } from "@/lib/messages";
import { nameOf, sizeOf } from "./stage";

const words = messages.site;
const { card } = words;
const { boundary, obstacles: say, changes } = words.wizard;

/** What the screens of the obstacles step share. Which of them is open is the step's. */
export interface ObstaclesStep {
  /** The marked obstacles of the file, without those that were added by hand. */
  inFile: readonly SiteShape[];
  /** How many obstacles are marked or were added by hand. */
  count: number;
  /** How many added by hand are left out, in a sentence. */
  leftOut: string | undefined;
  /** What an obstacle still lacks. */
  missing: (shape: SiteShape) => string | undefined;
  /** Removes one that was added by hand. */
  remove: (shape: SiteShape) => void;
  /** Opens the details of an obstacle, from its card. */
  toDetails: (id: string) => ShapeCardAction;
  /** Goes on: to the suggested obstacles while they wait, else to the next step. */
  next: () => void;
  /** Opens the file's shapes to mark more, once [save] has saved what this screen changed. */
  markMore: (save?: (then: () => void) => void) => void;
}

/** What a line lacks, by the API's reason to check its voltage. */
export const voltageMissing = (reason: VoltageToCheck | undefined) =>
  reason &&
  (reason === "not-known" ? say.missing["not-known"] : say.missing.voltage);

/** What an obstacle is on the site, with the setback that the API gives it. */
export const obstacleState = ({ setback }: SiteShape) =>
  setback
    ? fill(card.obstacle.setback, { value: formatSetback(setback.distance) })
    : card.obstacle.marked;

/** What a shape that is no obstacle is on the site. */
export const usedAs = ({ use }: SiteShape) =>
  use === "plot" ? card.obstacle.plot : card.obstacle.unused;

/** The bar's button. */
export const goOn = (onClick: () => void) => ({
  label: boundary.next,
  onClick,
});

/** The obstacles in the groups of Edit site. With [changeOf], each group says what the new file does to it. */
export function groupsOf(
  obstacles: readonly SiteShape[],
  {
    changeOf,
    missing,
    noteOf = sizeOf,
  }: {
    changeOf?: (id: string) => SiteChange["kind"] | undefined;
    missing: (shape: SiteShape) => string | undefined;
    noteOf?: (shape: SiteShape) => string | undefined;
  },
): ObstacleGroup[] {
  const { groups } = say;
  const changesIn = (
    mine: readonly SiteShape[],
    of: NonNullable<typeof changeOf>,
  ) => {
    const count = (kind: SiteChange["kind"]) =>
      mine.filter((it) => of(it.id) === kind).length;
    const [added, corrected] = [count("added"), count("corrected")];
    const notes = [
      corrected > 0 ? plural(corrected, groups.changed) : undefined,
      added > 0 ? plural(added, groups.added) : undefined,
    ].filter(Boolean);
    return notes.length > 0
      ? notes.join(words.details.head.separator)
      : changes.groups.unchanged;
  };
  return inGroups(obstacles).map(({ group, shapes }) => ({
    id: group,
    name: words.edit.groups[group],
    note: changeOf && changesIn(shapes, changeOf),
    obstacles: shapes.map((it) => ({
      id: it.id,
      name: nameOf(it, it.id),
      note: noteOf(it),
      missing: missing(it),
    })),
  }));
}
