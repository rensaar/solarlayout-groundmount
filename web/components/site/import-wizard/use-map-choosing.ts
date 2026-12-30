import { useRef } from "react";
import { Check, SquareDashedMousePointer } from "lucide-react";
import type {
  SiteMapProps,
  SiteShape,
  SweptArea,
} from "@solarlayout/ui/site/site-map";
import type { Swept } from "@/application/site/selection";
import { shapesInMapArea } from "@/components/site/actions";
import { messages } from "@/lib/messages";
import type { Wizard } from "./stage";
import { boxedText, type Look } from "./use-look";
import type { TickStep, TickUndo } from "./use-ticks";

const { choose } = messages.site.wizard;

const same = (found: readonly string[]) => found;

/**
 * The tool that chooses shapes on the map, for a screen with a list to tick.
 * A click ticks 1 shape or takes the tick away, and the backend finds what a
 * box holds.
 */
export function useMapChoosing(w: Pick<Wizard, "draft">) {
  const last = useRef<Swept>(undefined);
  const turns = useRef(0);
  const { id: importId, version } = w.draft;

  return {
    /** The last area drawn, which names thousands of shapes without a list. */
    swept: () => last.current,
    /** What the map needs for it on the screen of this [look]. */
    onMap({
      look,
      find,
      ticked,
      ticks,
      canTick,
      onTicked,
      held = same,
    }: {
      look: Look;
      find: (id: string) => SiteShape | undefined;
      ticked: readonly string[];
      ticks: TickUndo;
      canTick: (id: string) => boolean;
      /** Ticks these. A box ticks each of [boxed] now, also what had its tick. */
      onTicked: (
        ids: readonly string[],
        boxed?: readonly string[],
      ) => TickStep<string> | undefined;
      /** What a box holds, where that is more than the shapes found in it. */
      held?: (found: readonly string[]) => readonly string[];
    }): Pick<SiteMapProps, "choosing" | "message"> {
      // Once its ticks are gone, there is nothing left to say about a box.
      const { step } = look.boxed ?? {};
      const canUndo = step !== undefined && ticks.holds(step);
      const boxed = step && !canUndo ? undefined : look.boxed;
      return {
        choosing: {
          isOn: look.isChoosing,
          onChange: look.setChoosing,
          onChoose: (id) => {
            // What cannot be ticked says why instead.
            if (!canTick(id)) return look.show(id);
            // A box that chose nothing new is over with the next click.
            if (!look.boxed?.step) look.setBoxed(undefined);
            onTicked(
              ticked.includes(id)
                ? ticked.filter((it) => it !== id)
                : [...ticked, id],
            );
          },
          onSweep: (area: SweptArea, how) => {
            turns.current += 1;
            const turn = turns.current;
            void shapesInMapArea({ importId, area }).then((found) => {
              // A later area was drawn while this one was on its way.
              if (!found || turn !== turns.current) return;
              if (found.every(canTick))
                last.current = { area, ids: found, version };
              const ids = held(found).filter(canTick);
              const mine = new Set(ids);
              const others = ticked.filter((it) => !mine.has(it));
              if (how === "remove") {
                look.setBoxed(undefined);
                onTicked(others);
              } else {
                const step = onTicked([...others, ...ids], ids);
                // What had its tick already was chosen before.
                const had = ids.filter((it) => ticked.includes(it));
                look.setBoxed({
                  text: boxedText(step?.put ?? had, find),
                  step,
                });
              }
            });
          },
        },
        message: look.isChoosing
          ? {
              text: boxed?.text ?? choose.onMap.message,
              icon: boxed ? Check : SquareDashedMousePointer,
              actions: [
                ...(canUndo
                  ? [
                      {
                        label: messages.site.wizard.undo,
                        onClick: () => ticks.undo(step),
                      },
                    ]
                  : []),
                {
                  label: choose.onMap.done,
                  onClick: () => look.setChoosing(false),
                },
              ],
            }
          : undefined,
      };
    },
  };
}
