"use client";

import { startTransition, useEffect, useRef, useState } from "react";
import type { ReviewStep } from "@/app/(app)/projects/site-actions";
import type { PassedOver, SiteImport } from "@/domain/site";

/** 1 change to a draft, from the version it is at. With [left], it ended the draft, and the page goes on to another. */
export type Change = (
  version: number,
) => Promise<ReviewStep | { ok: true; left: true }>;

/**
 * Sends a draft's changes to the backend 1 after another, each from the
 * version the last one made, then reads what they changed. A change made
 * while another is on its way waits for it.
 */
export function useChanges(
  version: number,
  reread: (changed?: SiteImport) => Promise<void>,
) {
  const latest = useRef(version);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const [waiting, setWaiting] = useState(0);
  const [failure, setFailure] = useState<string>();
  const [passedOver, setPassedOver] = useState<PassedOver[]>();
  useEffect(() => {
    latest.current = version;
  }, [version]);

  async function run(step: Change, done?: (passed: number) => void) {
    const result = await step(latest.current);
    if (!result.ok) {
      if ("message" in result) setFailure(result.message);
      // Why it was refused may be in a draft that changed meanwhile.
      await reread();
      return;
    }
    if ("left" in result) return;
    latest.current = result.import.version;
    await reread(result.import);
    const passed = result.passedOver ?? [];
    if (passed.length > 0) setPassedOver(passed);
    startTransition(() =>
      done?.(passed.reduce((sum, it) => sum + it.count, 0)),
    );
  }

  return {
    /** A change is on its way. */
    pending: waiting > 0,
    /** [done] runs once the page has the draft as the change left it, with how many shapes it passed over. */
    change(step: Change, done?: (passed: number) => void) {
      // What the page says of an older change ends with a new one. A change
      // that only had to wait clears nothing, so no message goes unread.
      setFailure(undefined);
      setPassedOver(undefined);
      setWaiting((n) => n + 1);
      const turn = queue.current
        .then(() => run(step, done))
        .finally(() => setWaiting((n) => n - 1));
      // A change that failed does not stop the ones after it.
      queue.current = turn.catch(() => undefined);
      startTransition(() => turn);
    },
    failure,
    setFailure,
    passedOver,
    setPassedOver,
  };
}
