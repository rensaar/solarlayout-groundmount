import type { BuildInfo } from "@/domain/build-info";
import type { BuildInfoReader } from "./ports";

/** The build as the page shows it. */
export interface BuildInfoView extends BuildInfo {
  /** The commit's first 12 characters: enough to find it, short enough to read. */
  shortCommit: string;
}

const SHORT_COMMIT_LENGTH = 12;

export function toBuildInfoView(build: BuildInfo): BuildInfoView {
  return { ...build, shortCommit: build.commit.slice(0, SHORT_COMMIT_LENGTH) };
}

export async function buildInfo(
  reader: BuildInfoReader,
): Promise<BuildInfoView> {
  return toBuildInfoView(await reader.read());
}
