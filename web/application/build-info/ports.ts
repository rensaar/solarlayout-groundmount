import type { BuildInfo } from "@/domain/build-info";

/** Reads the running build from the backend. */
export interface BuildInfoReader {
  read(): Promise<BuildInfo>;
}
