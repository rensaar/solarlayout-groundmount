"use client";

import { useSyncExternalStore } from "react";
import { Toast } from "@rensaar/ui";
import { messages } from "@/lib/messages";

/** What just happened, and to what: "Project archived", "Bhadla Phase 2". */
export interface Notice {
  title: string;
  text: string;
}

// Outside React, so that a map page, which has a layout of its own, can
// confirm a change on the page that it opens next.
let shown: (Notice & { count: number; open: boolean }) | undefined;
const listeners = new Set<() => void>();

function show(next: typeof shown) {
  shown = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Confirms what the person just did, in a toast that a change of page keeps. */
export function notify(notice: Notice) {
  show({ ...notice, count: (shown?.count ?? 0) + 1, open: true });
}

/** The latest notice, inside the layout's ToastProvider. */
export function Notices() {
  const notice = useSyncExternalStore(
    subscribe,
    () => shown,
    () => undefined,
  );
  if (notice === undefined) return null;
  return (
    // A new toast for each notice, so that each is read out and timed.
    <Toast
      key={notice.count}
      tone="success"
      open={notice.open}
      onOpenChange={(open) => show({ ...notice, open })}
      description={notice.text}
      dismissLabel={messages.states.close}
    >
      {notice.title}
    </Toast>
  );
}
