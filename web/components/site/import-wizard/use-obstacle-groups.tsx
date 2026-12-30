import { useMemo } from "react";
import { ObstacleGroupsStep } from "@solarlayout/ui/site/import-wizard";
import type { SiteShape } from "@solarlayout/ui/site/site-map";
import { fill, plural } from "@/application/projects/view";
import { markShapes } from "@/components/site/actions";
import { messages } from "@/lib/messages";
import {
  goOn,
  groupsOf,
  type ObstaclesStep,
  obstacleState,
  usedAs,
} from "./obstacle-parts";
import type { Stage, Wizard } from "./stage";
import { useTicks } from "./use-ticks";

const NONE: readonly string[] = [];
const words = messages.site;
const { card } = words;
const { obstacles: say } = words.wizard;

/** What the list asks. For a new file, it says what became of the obstacles of the revision. */
function headingOf({ from, changes, byHand }: Wizard, inFile: number) {
  if (!from)
    return { title: say.suggested.title, body: say.suggested.bodyShort };
  const { title, same, changed } = say.again;
  if (byHand.length > 0)
    return {
      title,
      body: inFile > 0 ? say.byHand.body : say.byHand.bodyAlone,
    };
  const asBefore = changes.every(
    (it) => it.mark !== "obstacle" || it.kind === "unchanged",
  );
  return {
    title,
    body: fill(asBefore ? plural(inFile, same) : changed, {
      revision: from.number,
    }),
  };
}

/** The marked obstacles, by type: the user clears what is none. */
export function useObstacleGroups(
  w: Wizard,
  {
    inFile,
    leftOut,
    missing,
    remove,
    toDetails,
    next,
    markMore,
  }: ObstaclesStep,
): () => Stage {
  const { facts, byHand } = w;
  // What was cleared stays so while another obstacle is removed or corrected.
  const clearing = useTicks<string>(NONE, {
    key: useMemo(() => inFile.map((it) => it.id).join(), [inFile]),
  });
  const { ids: cleared, choose: setCleared, saved: clearedSaved } = clearing;
  // The map draws thousands of shapes again only when what it shows changes.
  const withoutCleared = useMemo(() => {
    const gone = new Set(cleared);
    return w.onMap.map((it): SiteShape =>
      gone.has(it.id) ? { ...it, use: "unmarked" } : it,
    );
  }, [w.onMap, cleared]);

  /** Saves what the user cleared, so that the next screen shows it so. */
  const leaveOutCleared = (then: () => void) =>
    w.change(
      (version) =>
        markShapes({
          ...w.ref,
          version,
          selection: { places: cleared.map(Number) },
          mark: "left-out",
        }),
      () => {
        clearedSaved(cleared);
        then();
      },
    );
  const goNext = () => {
    if (cleared.length === 0) return next();
    const checked = w.draft.progress?.obstaclesChecked === true;
    leaveOutCleared(() => {
      if (checked) next();
    });
    if (!checked) next();
  };

  return () => {
    const looking = w.look.on("obstacle-groups");
    const clear = (id: string, isOut: boolean) =>
      setCleared(isOut ? [...cleared, id] : cleared.filter((it) => it !== id));
    const changeOf = new Map(
      w.changes.map((it) => [String(it.place), it.kind]),
    );
    return {
      screen: "obstacle-groups",
      ticks: clearing.steps,
      onEscape: looking.id === undefined ? undefined : looking.close,
      primary: goOn(goNext),
      panel: (
        <ObstacleGroupsStep
          words={words}
          {...headingOf(w, inFile.length)}
          byHand={
            byHand.length > 0
              ? {
                  shapes: byHand,
                  missing,
                  onRemove: (id) => {
                    const it = w.byId.get(id);
                    if (it) remove(it);
                  },
                }
              : undefined
          }
          leftOut={leftOut}
          groups={groupsOf(inFile, {
            changeOf: w.from && ((id) => changeOf.get(id)),
            missing,
          })}
          cleared={cleared}
          onClearedChange={setCleared}
          lookedAtId={looking.id}
          onLook={looking.show}
          card={looking.card({
            find: (id) => w.byId.get(id),
            facts,
            is: (it) => {
              if (it.use !== "obstacle") return { state: usedAs(it) };
              // One that was added by hand is removed in its row.
              if (facts[it.id]?.removable)
                return { state: obstacleState(it), link: toDetails(it.id) };
              const isOut = cleared.includes(it.id);
              return {
                state: isOut ? card.obstacle.gone : obstacleState(it),
                action: {
                  label: isOut ? card.obstacle.back : card.obstacle.out,
                  onClick: () => void clear(it.id, !isOut),
                },
                link: isOut ? undefined : toDetails(it.id),
              };
            },
          })}
          onMore={() =>
            markMore(cleared.length === 0 ? undefined : leaveOutCleared)
          }
          pending={w.pending}
        />
      ),
      map: { shapes: withoutCleared, ...looking.map },
    };
  };
}
