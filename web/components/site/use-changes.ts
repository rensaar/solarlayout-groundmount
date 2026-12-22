"use client";

import { startTransition, useEffect, useRef, useState } from "react";
import type { ReviewStep } from "@/components/site/actions";
import type { PassedOver, SiteImport } from "@/domain/site";
import { opensPage } from "@/lib/opens-page";

/** 1 change to a draft, from the version it is at, with the draft as the last answer left it. With [left], it ended the draft, and the page goes on to another. */
export type Change = (
  version: number,
  draft: SiteImport,
) => Promise<ReviewStep | { ok: true; left: true } | undefined>;

/**
 * Sends a draft's changes to the backend 1 after another, each from the
 * version the last one made, then reads what they changed. A change made
 * while another is on its way waits for it. One that ends the draft is the
 * last: those that wait behind it are not sent.
 */
export function useChanges(
  draft: SiteImport,
  reread: (changed?: SiteImport) => Promise<void>,
) {
  const latest = useRef(draft);
  const ended = useRef(false);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const [waiting, setWaiting] = useState(0);
  const [failure, setFailure] = useState<string>();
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

  async function run(step: Change, done?: (passed: number) => void) {
    if (ended.current) return;
    const result = await step(latest.current.version, latest.current);
    // It gave no answer, and the person was told. If it was carried out, the
    // next change is from an older version: it is refused, and the page reads
    // the draft again.
    if (!result) return;
    if (!result.ok) {
      if ("message" in result) setFailure(result.message);
      // Why it was refused may be in a draft that changed meanwhile.
      await reread();
      return;
    }
    if ("left" in result) {
      ended.current = true;
      return;
    }
    latest.current = result.import;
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
      startTransition(() => opensPage(turn));
    },
    failure,
    setFailure,
    passedOver,
    setPassedOver,
  };
}
