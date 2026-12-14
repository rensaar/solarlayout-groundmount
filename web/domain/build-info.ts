// The build of the running platform, as the backend reports it. Types only:
// business rules live in the backend (web/CLAUDE.md).
export interface BuildInfo {
  version: string;
  commit: string;
}
