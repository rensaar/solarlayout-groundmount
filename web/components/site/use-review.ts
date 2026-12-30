import { useRouter } from "next/navigation";
import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { factsAfter } from "@/application/site/changed-facts";
import { joinedParts } from "@/application/site/overlaps";
import { draftShapes } from "@/application/site/shapes";
import { hasSteps, type Review, type ReviewNow } from "@/application/site/view";
import type { SiteShape } from "@solarlayout/ui/site/site-map";
import type { SiteImport } from "@/domain/site";
import { rereadReview } from "@/components/site/actions";

/**
 * The version each draft was last seen at in this tab. The browser's Back may
 * show a page as it was first read, before the changes made on it.
 */
const lastSeen = new Map<string, number>();

/**
 * A draft under review, as it is now. The geometry it started with never
 * changes, so it stays as the page read it; a change is followed by reading
 * only what it may have changed.
 */
export function useReview({ now: first, geometry }: Review) {
  const router = useRouter();
  const [now, setNow] = useState(first);
  /** What was read last. The page may not show it yet. */
  const latest = useRef(first);
  const { import: draft, facts } = now;
  const { id } = draft;
  const steps = hasSteps(draft);

  /**
   * Brings the page to what a change made of the draft. [changed] is the
   * import that the change answered with, if it did. When that says what is
   * different from the facts that the page has, nothing is read. It answers
   * with the draft that the page then has.
   */
  const reread = useCallback(
    async (changed?: SiteImport) => {
      const show = (read: ReviewNow) => {
        lastSeen.set(id, read.import.version);
        latest.current = read;
        startTransition(() => setNow(read));
        return read.import;
      };
      if (changed?.state === "draft") {
        const facts = factsAfter(latest.current.facts, changed);
        if (facts) return show({ ...latest.current, import: changed, facts });
      }
      const next = await rereadReview({
        importId: id,
        also: {
          import: changed === undefined,
          outlines: changed === undefined || changed.suggestedOutlines > 0,
          steps,
        },
      });
      if (!next) return undefined;
      const current = changed ?? next.import;
      // A draft that closed meanwhile has no review: the page sends the person on.
      if (current?.state !== "draft") {
        router.refresh();
        return undefined;
      }
      return show({ ...next, import: current });
    },
    [id, steps, router],
  );

  const firstVersion = first.import.version;
  useEffect(() => {
    if ((lastSeen.get(id) ?? firstVersion) > firstVersion) void reread();
  }, [id, firstVersion, reread]);

  const all = useMemo(
    () => draftShapes(geometry, facts, draft.overlaps),
    [geometry, facts, draft.overlaps],
  );
  const byId = useMemo(() => new Map(all.map((it) => [it.id, it])), [all]);
  const shapes = useMemo(() => {
    const parts = joinedParts(draft.joinedPlots, facts.shapes);
    return parts.size === 0
      ? all
      : all.filter(({ id }) => !parts.has(Number(id)));
  }, [all, draft.joinedPlots, facts.shapes]);
  /** The [shape] as the last answer left it, for a change that sends what it leaves alone too. */
  const shapeNow = (shape: SiteShape): SiteShape => {
    const { facts, import: draft } = latest.current;
    const read = draftShapes(geometry, facts, draft.overlaps);
    return read.find((it) => it.id === shape.id) ?? shape;
  };
  const factsById = useMemo(
    () => Object.fromEntries(facts.shapes.map((it) => [String(it.place), it])),
    [facts],
  );
  const parts = useMemo(
    () =>
      Object.fromEntries(
        facts.madeGeometry.flatMap((it) =>
          it.parts ? [[String(it.place), it.parts]] : [],
        ),
      ),
    [facts],
  );
  return {
    draft,
    shapes,
    /** Each shape, by its id on the map, with the parts of a joined plot, which `shapes` leaves out. */
    byId,
    shapeNow,
    /** Each shape's facts, by its id on the map. */
    facts: factsById,
    /** The parts of each boundary that crosses itself, by its id on the map. */
    parts,
    changes: now.changes,
    /** Every outline that the file draws, with those that are not suggested as the site. */
    outlines: now.outlines,
    suggestion: now.suggestion,
    reread,
  };
}
