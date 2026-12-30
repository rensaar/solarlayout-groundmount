import { useMemo, useState } from "react";
import { StepPanel } from "@solarlayout/ui/site/import-wizard";
import type { SiteShape } from "@solarlayout/ui/site/site-map";
import { fill, plural } from "@/application/projects/view";
import { checkObstacles, removeObstacle } from "@/components/site/actions";
import { messages } from "@/lib/messages";
import { obstacleDetails } from "./obstacle-details";
import { goOn, type ObstaclesStep, voltageMissing } from "./obstacle-parts";
import type { Stage, Wizard } from "./stage";
import { useMarkObstacles } from "./use-mark-obstacles";
import { useObstacleGroups } from "./use-obstacle-groups";
import { useSuggestedObstacles } from "./use-suggested-obstacles";

const words = messages.site;
const { obstacles: say, changes, check, choose } = words.wizard;

/** All the shapes to mark from, perhaps with 1 of them looked at, or the details of 1 obstacle. */
export type Shown = "all" | { lookAt: string | undefined } | { id: string };

/** Step 2: what stands on the land. It says which screen is open; each screen has its own file. */
export function useObstacles(w: Wizard): Stage & {
  /** Opens 1 obstacle for the last step, which it goes back to, or the file's shapes to mark more. */
  show: (what: Shown) => void;
} {
  const { draft, shapes, facts, byHand } = w;
  /** The list of the marked obstacles, or the file's shapes to mark. Until the user picks one, the draft says which. */
  const [screen, setScreen] = useState<"list" | "mark">();
  /** The user went through the marked obstacles, which come before the suggested ones. */
  const [kept, setKept] = useState(false);
  const [editing, setEditing] = useState<string>();
  /** The last step sent the user here, and takes them back. */
  const [isAsked, setAsked] = useState(false);
  const inFile = useMemo(
    () => shapes.filter((it) => it.use === "obstacle"),
    [shapes],
  );
  const count = inFile.length + byHand.length;
  const checked = draft.progress?.obstaclesChecked === true;
  const waiting = draft.progress?.obstaclesSuggested === true;

  const show = (what: Shown) => {
    setAsked(what !== "all");
    setEditing(typeof what === "object" && "id" in what ? what.id : undefined);
    if (what === "all" || "lookAt" in what) setScreen("mark");
    if (what !== "all" && "lookAt" in what && what.lookAt)
      w.look.lookOn("mark-obstacles", what.lookAt);
  };
  /** The way back to the last step, when it sent the user here. */
  const toCheck =
    w.corrected || isAsked
      ? {
          label: w.corrected ? changes.back : check.back,
          onClick: () => {
            setAsked(false);
            setEditing(undefined);
            setScreen(undefined);
            w.go();
          },
        }
      : undefined;
  const toSuggestions = waiting
    ? {
        label: choose.land.suggestions,
        onClick: () => {
          setScreen(undefined);
          setKept(true);
        },
      }
    : undefined;
  const next = () => {
    setScreen(undefined);
    if (waiting) return setKept(true);
    if (checked) return w.go();
    w.change(
      (version) => checkObstacles({ ...w.ref, version }),
      () => w.go(),
    );
  };

  const step: ObstaclesStep = {
    inFile,
    count,
    leftOut: draft.droppedObstacles
      ? plural(
          draft.droppedObstacles,
          byHand.length > 0 ? say.byHand.more : say.byHand.leftOut,
        )
      : undefined,
    missing: (shape) => {
      const { blockers = [], voltageToCheck } = facts[shape.id] ?? {};
      if (blockers.includes("no-type")) return say.missing["no-type"];
      return (
        voltageMissing(voltageToCheck) ??
        (shape.setback?.toCheck ? say.missing.setback : undefined)
      );
    },
    remove: ({ id, name }: SiteShape) =>
      void w.change(
        (version) => removeObstacle({ ...w.ref, version, place: Number(id) }),
        () => w.say(fill(say.byHand.removed, { name }), "last"),
      ),
    toDetails: (id) => ({
      label: words.card.obstacle.details,
      onClick: () => {
        setAsked(false);
        setEditing(id);
      },
    }),
    next,
    markMore: (save) => {
      if (!save) return show("all");
      // Saving may finish this step, which stays open.
      w.go("obstacles");
      save(() => show("all"));
    },
  };
  const groups = useObstacleGroups(w, step);
  const suggested = useSuggestedObstacles(w, step, () => setKept(false));
  const mark = useMarkObstacles(w, step, {
    back: toCheck ?? toSuggestions,
    toList: () => setScreen("list"),
  });
  const none = (): Stage => ({
    screen: "no-obstacles",
    primary: goOn(next),
    panel: (
      <StepPanel
        title={say.none.title}
        body={say.none.body}
        link={{ label: say.none.mark, onClick: () => show("all") }}
        pending={w.pending}
      />
    ),
  });

  const open = (): Stage => {
    const shape = editing === undefined ? undefined : w.byId.get(editing);
    if (shape?.use === "obstacle")
      return obstacleDetails(
        w,
        step,
        shape,
        toCheck?.onClick ?? (() => setEditing(undefined)),
      );
    if (screen === "mark") return mark();
    // The marked obstacles come first, then the suggested ones.
    if (count > 0 && (screen === "list" || !(kept && waiting))) return groups();
    if (screen === "list") return mark();
    if (waiting) return suggested();
    return count === 0 && !checked ? none() : mark();
  };
  const focus = shapes.filter((it) => it.use === "plot").map((it) => it.id);
  return { show, focus, ...open() };
}
