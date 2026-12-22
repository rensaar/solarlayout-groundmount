import { useEffect, useRef } from "react";

/**
 * A field to start in when `start` says so: it takes the cursor and comes to
 * the middle of the screen. An effect, not autoFocus: Next.js keeps a page
 * while it is hidden, and only effects run again when the person comes back.
 */
export function useStartIn(start: boolean) {
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!start) return;
    field.current?.focus({ preventScroll: true });
    field.current?.scrollIntoView({ block: "center" });
  }, [start]);
  return field;
}
