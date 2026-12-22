// A project, as the backend reports it (contracts/project.yaml). Types only:
// the backend holds every rule a project follows (web/CLAUDE.md).

/** A power in watts, the unit the API speaks (SI). */
export interface Power {
  value: number;
  unit: "W";
}

export type ContractKind = "tender" | "ppa" | "captive";

/** What was agreed for a project, as far as it is known. */
export interface Contract {
  kind?: ContractKind;
  capacityAc?: Power;
}

/** An archived project and its site are read only, until it is restored. */
export type ProjectState = "active" | "archived";

export interface Project extends ProjectDetails {
  id: string;
  /** Absent when nothing is known of it. */
  contract?: Contract;
  state: ProjectState;
  /** While the project is archived. */
  archivedAt?: string;
  /** The version the backend's ETag names; a change sends it back. */
  version: number;
  createdAt: string;
  updatedAt: string;
}

/** A project's basic information. */
export interface ProjectDetails {
  name: string;
  description?: string;
  notes?: string;
}

/** What a person can set on a new project. */
export interface ProjectInput extends ProjectDetails {
  contract?: Contract;
}

/** The version of a project that a change was made from. */
export interface ProjectRef {
  id: string;
  version: number;
}

/** 1 page of projects, newest first, and the cursor of the next one. */
export interface ProjectPage {
  items: Project[];
  nextCursor?: string;
}

/** The input fields a rule can refuse. */
export type ProjectField = keyof ProjectDetails | keyof Contract;
