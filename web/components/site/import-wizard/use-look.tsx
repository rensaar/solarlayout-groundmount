import { type ReactNode, type RefObject, useState } from "react";
import {
  ShapeCard,
  type ShapeCardAction,
} from "@solarlayout/ui/site/shape-card";
import type {
  SiteMapHandle,
  SiteMapProps,
  SiteShape,
} from "@solarlayout/ui/site/site-map";
import { plural } from "@/application/projects/view";
import { shapeFacts } from "@/application/site/shape-card";
import type { DraftShape } from "@/domain/site";
import { messages } from "@/lib/messages";
import { nameOf } from "./stage";

const words = messages.site;
const { onMap } = words.wizard.choose;

/** What the last box on the map chose, with its step on the ticks. */
export interface Boxed {
  text: string;
  step?: object;
}

interface Held {
  screen: string;
  id?: string;
  also: readonly string[];
  isChoosing: boolean;
  boxed?: Boxed;
}

/** Where a card finds its shape, and what the screen says of it. */
interface CardOf {
  find: (id: string) => SiteShape | undefined;
  facts: Readonly<Record<string, DraftShape>>;
  is: (shape: SiteShape) => {
    state: string;
    action?: ShapeCardAction;
    link?: ShapeCardAction;
  };
}

/** What the person looks at on 1 screen, and whether the tool that chooses is on. */
export interface Look {
  /** The shape that they look at. */
  id: string | undefined;
  /** Looks at a shape from a list. The map moves only when the shape cannot be seen. */
  show: (id: string) => void;
  close: () => void;
  isChoosing: boolean;
  setChoosing: (isOn: boolean) => void;
  boxed: Boxed | undefined;
  setBoxed: (boxed: Boxed | undefined) => void;
  /** For the map: a click looks at a shape, and changes nothing. */
  map: Pick<SiteMapProps, "selectedIds" | "onSelectedIdsChange">;
  /** What the shape is, for the foot of the panel. Undefined while nothing is looked at. */
  card: (of: CardOf) => ReactNode;
}

const NONE: readonly string[] = [];

/**
 * What the person looks at. It belongs to 1 screen, and is gone with it.
 * Nothing here changes the draft or a tick.
 */
export function useLook(map: RefObject<SiteMapHandle | null>) {
  const [held, setHeld] = useState<Held>();
  /** Looks at a shape on a screen that is about to open. */
  const lookOn = (screen: string, id: string) =>
    setHeld({ screen, id, also: NONE, isChoosing: false });
  const on = (screen: string): Look => {
    const now: Held =
      held?.screen === screen
        ? held
        : { screen, also: NONE, isChoosing: false };
    const look = (id: string | undefined, also: readonly string[] = NONE) =>
      setHeld({ ...now, id, also });
    const { id } = now;
    const close = () => {
      look(undefined);
      // The card takes its buttons with it.
      map.current?.focus();
    };
    const show = (next: string) => {
      look(next);
      map.current?.show(next);
    };
    return {
      id,
      show,
      close,
      isChoosing: now.isChoosing,
      // A click then chooses, so what was looked at would only stand in the way.
      setChoosing: (isChoosing) =>
        setHeld({ screen, also: NONE, isChoosing, boxed: undefined }),
      boxed: now.boxed,
      setBoxed: (boxed) =>
        // The answer about a box can come after the person left.
        setHeld((it) => (it?.screen === screen ? { ...it, boxed } : it)),
      map: {
        selectedIds: id === undefined ? NONE : [id],
        onSelectedIdsChange: ([next], also) => look(next, also),
      },
      card: (of) =>
        id === undefined
          ? undefined
          : shapeCard({
              ...of,
              id,
              also: now.also,
              onLook: look,
              onClose: close,
            }),
    };
  };
  return { on, lookOn };
}

/** The facts of the shape with this [id], or undefined where the draft has none. */
export function shapeCard({
  id,
  also,
  onLook,
  onClose,
  find,
  facts,
  is,
}: CardOf & {
  id: string;
  /** The other shapes under the click. */
  also: readonly string[];
  onLook: (id: string, also: readonly string[]) => void;
  onClose: () => void;
}) {
  const shape = find(id);
  if (!shape) return undefined;
  const { about, problem, hint } = shapeFacts(shape, facts[id]);
  return (
    <ShapeCard
      words={words}
      name={nameOf(shape, id)}
      about={about}
      problem={problem}
      hint={hint}
      {...is(shape)}
      also={also.flatMap((other) => {
        const it = find(other);
        return it ? [{ id: other, name: nameOf(it, other) }] : [];
      })}
      // What was looked at is then one of the others.
      onLook={(next) =>
        onLook(next, [id, ...also.filter((other) => other !== next)])
      }
      onClose={onClose}
    />
  );
}

/** Says how many shapes a box on the map chose. */
export const boxedText = (
  ids: readonly string[],
  find: (id: string) => SiteShape | undefined,
) =>
  ids.length === 0
    ? onMap.none
    : plural(
        ids.length,
        ids.every((id) => find(id)?.geometry.type === "Point")
          ? onMap.points
          : onMap.shapes,
      );
