import { useState } from "react";

/**
 * The shapes that the person ticked and that no change has yet. A tick stays
 * through each new version of the draft, so one that is made while another
 * mark is being saved is not lost.
 */
export function useTicks(isFree: (id: string) => boolean) {
  const [ticked, setTicked] = useState<readonly string[]>([]);
  return {
    selected: ticked.filter(isFree),
    choose: setTicked,
    /** The draft has what became of these, so they are no longer ticked, also after an undo. */
    done(ids: readonly string[]) {
      const gone = new Set(ids);
      setTicked((now) => now.filter((id) => !gone.has(id)));
    },
  };
}
