import { unstable_rethrow } from "next/navigation";
import { freshSession } from "./session";

/** Why what a person asked for was not done: the session, the way to Clerk, or a read that failed. */
export type NotDone = "signedOut" | "unreachable" | "notLoaded";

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
 * work. When it cannot go, the person is told and it answers undefined, so the
 * page stays as it is, with what they typed.
 */
export function sent<A extends unknown[], R>(
  action: Action<A, R>,
): Action<A, R | undefined> {
  return async (...args) => {
    const session = await freshSession();
    if (session === "fresh") return action(...args);
    tell(session);
    return undefined;
  };
}

/** An action that only reads. When it fails, the person is told, and it answers undefined. */
export function read<A extends unknown[], R>(
  action: Action<A, R>,
): Action<A, R | undefined> {
  const send = sent(action);
  return async (...args) => {
    try {
      return await send(...args);
    } catch (error) {
      unstable_rethrow(error);
      tell("notLoaded");
      return undefined;
    }
  };
}
