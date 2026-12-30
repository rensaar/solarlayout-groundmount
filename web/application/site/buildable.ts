import type { DraftBuildableAreaPreview, SiteImport } from "@/domain/site";

/** What was read last: the version that it was asked for, and the answer, if any. */
export interface BuildableRead {
  askedFor: number;
  answer?: DraftBuildableAreaPreview;
}

/** Whether the API has a buildable area for the draft: only when nothing stops it from being saved. */
export const hasBuildable = ({ readiness }: Pick<SiteImport, "readiness">) =>
  readiness.blockers.length === 0;

/**
 * What a draft at this version shows of its buildable area. An answer about
 * another version is never shown, as its land or its setbacks were different.
 */
export function buildableNow(
  draft: Pick<SiteImport, "readiness" | "version">,
  read: BuildableRead | undefined,
): DraftBuildableAreaPreview | "notReady" | "updating" | "failed" {
  if (!hasBuildable(draft)) return "notReady";
  if (read?.answer?.version === draft.version) return read.answer;
  return read?.askedFor === draft.version ? "failed" : "updating";
}
