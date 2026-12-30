import { useMemo } from "react";
import {
  ObstacleGroupsStep,
  type ObstacleGroupsStepProps,
  useWizardSize,
} from "@solarlayout/ui/site/import-wizard";
import type { SiteShape } from "@solarlayout/ui/site/site-map";
import { formatVoltage } from "@/application/site/view";
import { acceptObstacles } from "@/components/site/actions";
import { messages } from "@/lib/messages";
import {
  goOn,
  groupsOf,
  type ObstaclesStep,
  obstacleState,
  usedAs,
  voltageMissing,
} from "./obstacle-parts";
import { sizeOf, type Stage, type Wizard } from "./stage";
import { useTicks } from "./use-ticks";

const NONE: readonly string[] = [];
const words = messages.site;
const { card } = words;
const { obstacles: say } = words.wizard;

/** The obstacles that the names in the file suggest: the user clears what is none, and accepts the rest. */
export function useSuggestedObstacles(
  w: Wizard,
  { count, leftOut, markMore }: ObstaclesStep,
  /** Goes back to the marked obstacles, which come first. */
  onBack: () => void,
): () => Stage {
  // What the user cleared stays cleared when this step is opened again.
  const refusing = useTicks<string>(NONE, {
    key: w.draft.version,
    stays: true,
  });
  const { ids: refused, choose: setRefused } = refusing;
  const byPlace = useMemo(
    () => new Map(w.suggestion.obstacles.map((it) => [String(it.place), it])),
    [w.suggestion],
  );
  const asSuggested = useMemo(() => {
    const out = new Set(refused);
    return w.onMap.map((it): SiteShape => {
      const found = byPlace.get(it.id);
      if (!found) return it;
      if (out.has(it.id)) return { ...it, use: "unmarked" };
      return { ...it, use: "obstacle", obstacleType: found.type };
    });
  }, [w.onMap, byPlace, refused]);
  const suggestedById = useMemo(
    () => new Map(asSuggested.map((it) => [it.id, it])),
    [asSuggested],
  );

  return () => {
    const out = new Set(refused);
    const looking = w.look.on("suggested-obstacles");
    const suggested = [...byPlace].flatMap(([id, it]) => {
      const shape = w.byId.get(id);
      return shape ? [{ ...shape, obstacleType: it.type }] : [];
    });
    /** Saves which of them are obstacles. The next screen then shows and counts them. */
    const accept = (then: () => void) =>
      w.change(
        (version) =>
          acceptObstacles({
            ...w.ref,
            version,
            places: suggested
              .filter((it) => !out.has(it.id))
              .map((it) => Number(it.id)),
          }),
        then,
      );
    return {
      screen: "suggested-obstacles",
      ticks: refusing.steps,
      onEscape: looking.id === undefined ? undefined : looking.close,
      primary: goOn(() => accept(() => w.go())),
      panel: (
        <SuggestedObstacles
          groups={groupsOf(suggested, {
            noteOf: (it) => {
              const volts = byPlace.get(it.id)?.lineVoltage;
              return volts ? formatVoltage(volts) : sizeOf(it);
            },
            missing: ({ id }) =>
              voltageMissing(byPlace.get(id)?.voltageToCheck),
          })}
          leftOut={count === 0 ? leftOut : undefined}
          cleared={refused}
          onClearedChange={setRefused}
          lookedAtId={looking.id}
          onLook={looking.show}
          card={looking.card({
            find: (id) => suggestedById.get(id),
            facts: w.facts,
            is: (it) => {
              if (!byPlace.has(it.id))
                return {
                  state: it.use === "obstacle" ? obstacleState(it) : usedAs(it),
                };
              const isOut = out.has(it.id);
              return {
                state: isOut ? card.obstacle.gone : card.obstacle.chosen,
                action: {
                  label: isOut ? card.obstacle.back : card.obstacle.out,
                  onClick: () =>
                    void setRefused(
                      isOut
                        ? refused.filter((id) => id !== it.id)
                        : [...refused, it.id],
                    ),
                },
              };
            },
          })}
          onMore={() => markMore(accept)}
          onBack={count > 0 ? onBack : undefined}
          pending={w.pending}
        />
      ),
      map: {
        shapes: asSuggested,
        ...looking.map,
      },
    };
  };
}

/** The obstacles that the names in the file suggest, all selected. */
function SuggestedObstacles(
  props: Omit<ObstacleGroupsStepProps, "words" | "title" | "body">,
) {
  const phone = useWizardSize() === "phone";
  const { title, body, bodyShort } = say.suggested;
  return (
    <ObstacleGroupsStep
      {...props}
      words={words}
      title={title}
      body={phone ? bodyShort : body}
    />
  );
}
