// A project, as the backend reports it (contracts/project.yaml). Types only:
// the backend holds every rule a project follows (web/CLAUDE.md).

/** A power in watts, the unit the API speaks (SI). */
export interface Power {
  value: number;
  unit: "W";
}

export interface Project {
  id: string;
  name: string;
  description?: string;
  notes?: string;
  offtaker?: string;
  contractedCapacityAc?: Power;
  /** The version the backend's ETag names; a change sends it back. */
  version: number;
  createdAt: string;
  updatedAt: string;
}

/** What a person can set on a project. */
export interface ProjectInput {
  name: string;
  description?: string;
  notes?: string;
  offtaker?: string;
  contractedCapacityAc?: Power;
}

/** 1 page of projects, newest first, and the cursor of the next one. */
export interface ProjectPage {
  items: Project[];
  nextCursor?: string;
}

/** The input fields a rule can refuse. */
export type ProjectField = keyof ProjectInput;
