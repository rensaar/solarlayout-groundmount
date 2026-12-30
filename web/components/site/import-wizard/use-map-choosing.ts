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
    }: {
      look: Look;
      find: (id: string) => SiteShape | undefined;
      ticked: readonly string[];
      ticks: TickUndo;
      canTick: (id: string) => boolean;
      onTicked: (ids: readonly string[]) => TickStep<string> | undefined;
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
              const ids = found.filter(canTick);
              if (ids.length === found.length)
                last.current = { area, ids, version };
              const mine = new Set(ids);
              const others = ticked.filter((it) => !mine.has(it));
              const step = onTicked(
                how === "remove" ? others : [...others, ...ids],
              );
              if (how === "add")
                look.setBoxed({
                  text: boxedText(step?.put ?? ids, find),
                  step,
                });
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
