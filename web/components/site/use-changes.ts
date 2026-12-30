"use client";

import { startTransition, useEffect, useRef, useState } from "react";
import type { ReviewStep } from "@/components/site/actions";
import type { PassedOver, SiteImport } from "@/domain/site";
import { opensPage } from "@/lib/opens-page";

/** The answer of a change that found nothing to do, such as an Undo when an earlier one took the last step back. */
export const NOTHING = "nothing";

type Answer =
  ReviewStep | { ok: true; left: true } | typeof NOTHING | undefined;

/** 1 change to a draft, from the version it is at, with the draft as the last answer left it. With [left], it ended the draft, and the page goes on to another. */
export type Change = (version: number, draft: SiteImport) => Promise<Answer>;

/** A change that goes on behind one that did not come through, which [missed] says. */
export type ChangeAnyway = (
  version: number,
  draft: SiteImport,
  missed: boolean,
) => Promise<Answer>;

/**
 * Sends a draft's changes to the backend 1 after another, each from the
 * version the last one made, then reads what they changed. A change made
 * while another is on its way waits for it. If that one does not come
 * through, those that wait are not sent: the user made them on a draft that
 * never was, and decides again. One that ends the draft is the last, too.
 */
export function useChanges(
  draft: SiteImport,
  reread: (changed?: SiteImport) => Promise<SiteImport | undefined>,
) {
  const latest = useRef(draft);
  const ended = useRef(false);
  /** How many changes did not come through. */
  const failed = useRef(0);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const [waiting, setWaiting] = useState(0);
  const [failure, setFailure] = useState<{ title?: string; message: string }>();
  const [passedOver, setPassedOver] = useState<PassedOver[]>();
  useEffect(() => {
    latest.current = draft;
  }, [draft]);
  // The browser's Back may show this page again, which then answers clicks.
  useEffect(
    () => () => {
      ended.current = false;
    },
    [],
  );

  async function run(
    send: () => Promise<Answer>,
    done?: (passed: number) => void,
    lost?: (now: SiteImport) => void,
  ): Promise<boolean> {
    const result = await send();
    if (result === NOTHING) return true;
    if (!result?.ok) {
      // Without an answer it may have been carried out, and why it was refused
      // may be in a draft that changed meanwhile: the draft says which.
      try {
        latest.current = (await reread()) ?? latest.current;
      } finally {
        // Only now does the page show the draft as it is. What the user did
        // before that waits behind this failure, and does not clear its message.
        failed.current += 1;
        if (result && "message" in result) setFailure(result);
      }
      if (!result) lost?.(latest.current);
      return false;
    }
    if ("left" in result) {
      ended.current = true;
      return true;
    }
    latest.current = result.import;
    await reread(result.import);
    const passed = result.passedOver ?? [];
    if (passed.length > 0) setPassedOver(passed);
    startTransition(() =>
      done?.(passed.reduce((sum, it) => sum + it.count, 0)),
    );
    return true;
  }

  /** Runs [turn] once the changes before it are done, with whether one of them did not come through. */
  function wait(turn: (missed: boolean) => Promise<boolean>): Promise<boolean> {
    // What the page says of an older change ends with a new one. A change
    // that only had to wait clears nothing, so no message goes unread.
    setFailure(undefined);
    setPassedOver(undefined);
    setWaiting((n) => n + 1);
    const failedBefore = failed.current;
    const done = queue.current
      .then(() => !ended.current && turn(failed.current > failedBefore))
      .finally(() => setWaiting((n) => n - 1));
    const cameThrough = done.catch(() => false);
    queue.current = cameThrough.then(() => undefined);
    startTransition(() => opensPage(done.then(() => undefined)));
    return cameThrough;
  }

  return {
    /** A change is on its way. */
    pending: waiting > 0,
    /** [done] runs once the page has the draft as the change left it, with how many shapes it passed over. [lost] runs when it gave no answer, once the draft was read again, and when it was not sent. The answer says whether it came through. */
    change(
      step: Change,
      done?: (passed: number) => void,
      lost?: (now: SiteImport) => void,
    ): Promise<boolean> {
      return wait(async (missed) => {
        if (!missed)
          return run(
            () => step(latest.current.version, latest.current),
            done,
            lost,
          );
        lost?.(latest.current);
        return false;
      });
    },
    /** As [change], also behind one that did not come through: for what is right whatever became of that one, such as to discard the draft. */
    changeAnyway: (step: ChangeAnyway): Promise<boolean> =>
      wait((missed) =>
        run(() => step(latest.current.version, latest.current, missed)),
      ),
    failure,
    setFailure,
    passedOver,
    setPassedOver,
  };
}
