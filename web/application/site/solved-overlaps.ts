import type { SolvedGroup } from "@solarlayout/ui/site/solved-overlaps";
import { fill, plural } from "@/application/projects/view";
import type { Overlap, SiteImport } from "@/domain/site";
import { messages } from "@/lib/messages";
import { otherOf, pairOf, solvedOf } from "./overlaps";
import { formatArea } from "./view";

const words = messages.site.wizard.overlap.solved;
const list = new Intl.ListFormat("en-IN", { type: "conjunction" });

/** What happened to the plots that overlapped, in 1 group for each kind. */
export function solvedGroups({
  draft,
  revision,
  nameOf,
}: {
  draft: Pick<SiteImport, "overlaps" | "joinedPlots">;
  /** The current revision, for land that a plot has in it. */
  revision?: number;
  nameOf: (place: number) => string;
}): SolvedGroup[] {
  const solved = solvedOf(draft.overlaps);
  const lineOf = (overlap: Overlap) => {
    const { state, area, keptBy = overlap.places[0] } = overlap;
    const say =
      state === "strip-fixed"
        ? words.strip
        : state === "kept-as-now" && revision !== undefined
          ? words["kept-as-now"]
          : words.answered;
    return {
      id: `${state}-${pairOf(overlap)}`,
      text: fill(say, {
        area: formatArea(area),
        keeper: nameOf(keptBy),
        other: nameOf(otherOf(overlap, keptBy)),
        revision: revision ?? "",
      }),
      pair: pairOf(overlap),
    };
  };
  const groups = [
    {
      kind: "strip" as const,
      lines: solved.filter((it) => it.state === "strip-fixed").map(lineOf),
    },
    {
      kind: "kept" as const,
      lines: solved.filter((it) => it.state !== "strip-fixed").map(lineOf),
    },
    {
      kind: "joined" as const,
      lines: draft.joinedPlots.map(({ place, from }) => ({
        id: `joined-${place}`,
        text: fill(words.joined, { names: list.format(from.map(nameOf)) }),
      })),
    },
  ];
  return groups
    .filter(({ lines }) => lines.length > 0)
    .map((group) => ({
      ...group,
      summary: plural(group.lines.length, words.several[group.kind]),
    }));
}
