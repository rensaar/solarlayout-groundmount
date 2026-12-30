"use client";

import { startTransition, useEffect, useRef, useState } from "react";
import type { ReviewStep } from "@/components/site/actions";
import type { PassedOver, SiteImport } from "@/domain/site";
import { opensPage } from "@/lib/opens-page";

/** 1 change to a draft, from the version it is at, with the draft as the last answer left it. With [missed], one that waited before it did not come through. With [left], it ended the draft, and the page goes on to another. */
export type Change = (
  version: number,
  draft: SiteImport,
  missed: boolean,
) => Promise<ReviewStep | { ok: true; left: true } | undefined>;

/**
 * Sends a draft's changes to the backend 1 after another, each from the
 * version the last one made, then reads what they changed. A change made
 * while another is on its way waits for it. One that ends the draft is the
 * last: those that wait behind it are not sent.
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
    step: Change,
    failedBefore: number,
    done?: (passed: number) => void,
    lost?: (now: SiteImport) => void,
  ): Promise<boolean> {
    if (ended.current) return false;
    const result = await step(
      latest.current.version,
      latest.current,
      failed.current > failedBefore,
    );
    if (!result?.ok) {
      failed.current += 1;
      if (result && "message" in result) setFailure(result);
      // Without an answer it may have been carried out, and why it was refused
      // may be in a draft that changed meanwhile: the draft says which.
      latest.current = (await reread()) ?? latest.current;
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

  return {
    /** A change is on its way. */
    pending: waiting > 0,
    /** [done] runs once the page has the draft as the change left it, with how many shapes it passed over. [lost] runs when it gave no answer, once the draft was read again. The answer says whether it came through. */
    change(
      step: Change,
      done?: (passed: number) => void,
      lost?: (now: SiteImport) => void,
    ): Promise<boolean> {
      // What the page says of an older change ends with a new one. A change
      // that only had to wait clears nothing, so no message goes unread.
      setFailure(undefined);
      setPassedOver(undefined);
      setWaiting((n) => n + 1);
      const failedBefore = failed.current;
      const turn = queue.current
        .then(() => run(step, failedBefore, done, lost))
        .finally(() => setWaiting((n) => n - 1));
      // A change that failed does not stop the ones after it.
      const cameThrough = turn.catch(() => false);
      queue.current = cameThrough.then(() => undefined);
      startTransition(() => opensPage(turn.then(() => undefined)));
      return cameThrough;
    },
    failure,
    setFailure,
    passedOver,
    setPassedOver,
  };
}
