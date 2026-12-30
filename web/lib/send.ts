import { unstable_rethrow } from "next/navigation";
import { freshSession } from "./session";

/** What became of an action that gave no answer: it was not sent, for the session or the way to Clerk, it may have been carried out, or it only read. */
export type NotDone = "signedOut" | "unreachable" | "unknown" | "notLoaded";

// Outside React, as notices are: an action is sent from anywhere on a page,
// and its layout says what became of it (components/not-done.tsx).
let told: NotDone | undefined;
const listeners = new Set<() => void>();

export function tell(next: NotDone | undefined) {
  told = next;
  listeners.forEach((listener) => listener());
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const lastTold = () => told;

type Action<A extends unknown[], R> = (...args: A) => Promise<R>;

/**
 * A Server Action as a component calls it: it goes with a session token that
 * has time left. It is never sent twice, since the first may have done its
 * work. When it cannot go, or fails on its way, the person is told and it
 * answers undefined, so the page stays as it is, with what they typed.
 */
export function sent<A extends unknown[], R>(
  action: Action<A, R>,
  failed: NotDone | "untold" = "unknown",
): Action<A, R | undefined> {
  // What was said of a change stays: the read that follows it says less.
  const say = (it: NotDone | "untold") => {
    if (failed === "untold" || it === "untold") return;
    if (failed !== "notLoaded" || told === undefined) tell(it);
  };
  return async (...args) => {
    const session = await freshSession();
    if (session !== "fresh") {
      say(session);
      return undefined;
    }
    try {
      return await action(...args);
    } catch (error) {
      // A redirect is an answer, not a failure.
      unstable_rethrow(error);
      say(failed);
      return undefined;
    }
  };
}

/** An action that only reads, so when it fails, nothing was changed. */
export const read = <A extends unknown[], R>(action: Action<A, R>) =>
  sent(action, "notLoaded");

/** A read that the person did not ask for and can do without: when it fails, nobody is told. */
export const readQuietly = <A extends unknown[], R>(action: Action<A, R>) =>
  sent(action, "untold");
