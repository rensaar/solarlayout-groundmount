import type { ReviewStep } from "@/components/site/actions";
import type { ChangeAnyway } from "./use-changes";

/**
 * Goes back from Edit site. A draft that ends when it is left is discarded,
 * and the discard opens the project. In every other case the draft stays, also
 * when a change just before did not come through, or somebody made one
 * meanwhile, which refuses the discard.
 */
export const leaveEdit =
  (
    discard: (version: number) => Promise<ReviewStep | undefined>,
    goBack: () => void,
  ): ChangeAnyway =>
  async (version, draft, missed) => {
    if (draft.endsWhenLeft && !missed) await discard(version);
    goBack();
    return { ok: true, left: true };
  };
