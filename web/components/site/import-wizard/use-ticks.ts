import { useState } from "react";

/** 1 action on the ticks of a screen, however many it changed. */
export interface TickStep<T> {
  put: readonly T[];
  took: readonly T[];
}

/** What is ticked and not saved yet, with the steps to it, and the ones that were undone. */
interface Ticks<T> {
  ids: readonly T[];
  done: readonly TickStep<T>[];
  undone: readonly TickStep<T>[];
}

/** The ticks of a screen, for the Undo and the Redo in the bar and for a message about 1 of them. */
export interface TickUndo {
  canUndo: boolean;
  canRedo: boolean;
  /** Takes back the last step, or the 1 given, which leaves the ones after it. */
  undo: (step?: object) => void;
  redo: () => void;
  /** The step is still to be seen: nothing took it back, and nothing changed its shapes again. */
  holds: (step: object) => boolean;
}

const less = <T>(ids: readonly T[], gone: readonly T[]) => {
  const out = new Set(gone);
  return ids.filter((id) => !out.has(id));
};

const swap = <T>(
  ids: readonly T[],
  put: readonly T[],
  took: readonly T[],
): readonly T[] => [...less(ids, [...put, ...took]), ...put];

/** Leaves out the ids that the screen no longer has to tick, and each step with nothing left in it. */
function only<T>({ ids, done, undone }: Ticks<T>, has: (id: T) => boolean) {
  const left = (steps: readonly TickStep<T>[]) =>
    steps.flatMap((step) => {
      const { put, took } = step;
      if (put.every(has) && took.every(has)) return [step];
      const rest = { put: put.filter(has), took: took.filter(has) };
      return rest.put.length + rest.took.length > 0 ? [rest] : [];
    });
  return { ids: ids.filter(has), done: left(done), undone: left(undone) };
}

const all = () => true;

/**
 * What the person ticked on 1 screen and no change has yet, with an Undo of
 * its own. With a new [key] it starts again from [start]. With [stays], the
 * ticks outlive the key and only the steps to them go.
 */
export function useTicks<T>(
  start: readonly T[],
  {
    key,
    stays = false,
    has = all,
  }: {
    key?: string | number;
    stays?: boolean;
    /** Whether the screen still has it to tick. */
    has?: (id: T) => boolean;
  } = {},
) {
  const [held, setHeld] = useState<Ticks<T> & { key: typeof key }>();
  const read = (it: typeof held): Ticks<T> => {
    const isNow = it?.key === key;
    const ids = it && (isNow || stays) ? it.ids : start;
    return only(
      { ids, done: [], undone: [], ...(isNow ? it : undefined) },
      has,
    );
  };
  const update = (next: (now: Ticks<T>) => Ticks<T>) => {
    setHeld((it) => ({ ...next(read(it)), key }));
  };
  const { ids, done, undone } = read(held);

  const steps: TickUndo = {
    canUndo: done.length > 0,
    canRedo: undone.length > 0,
    undo: (which) => {
      update((now) => {
        const step = which
          ? now.done.find((it) => it === which)
          : now.done.at(-1);
        if (!step) return now;
        return {
          ids: swap(now.ids, step.took, step.put),
          done: now.done.filter((it) => it !== step),
          undone: [...now.undone, step],
        };
      });
    },
    redo: () => {
      update((now) => {
        const step = now.undone.at(-1);
        if (!step) return now;
        return {
          ids: swap(now.ids, step.put, step.took),
          done: [...now.done, step],
          undone: now.undone.slice(0, -1),
        };
      });
    },
    holds: (which) => {
      const at = done.findIndex((it) => it === which);
      const step = done[at];
      if (!step) return false;
      const mine = new Set([...step.put, ...step.took]);
      return !done
        .slice(at + 1)
        .some(({ put, took }) => [...put, ...took].some((id) => mine.has(id)));
    },
  };
  return {
    ids,
    steps,
    /** Ticks exactly these. Says which step that was, if it changed anything. */
    choose(next: readonly T[]): TickStep<T> | undefined {
      const step = { put: less(next, ids), took: less(ids, next) };
      if (step.put.length + step.took.length === 0) return undefined;
      update((now) => ({
        ids: swap(now.ids, step.put, step.took),
        done: [...now.done, step],
        undone: [],
      }));
      return step;
    },
    /** The draft has what became of these, so they are no longer ticked, also after an undo. */
    saved(gone: readonly T[]) {
      const out = new Set(gone);
      update((now) => only(now, (id) => !out.has(id)));
    },
  };
}
