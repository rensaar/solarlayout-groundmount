import type { Project, ProjectInput, ProjectPage } from "@/domain/project";

/** A rule the backend found broken, by the field it concerns. */
export interface FieldProblem {
  field: string;
  code: "required" | "blank" | "too-long" | "not-positive" | "invalid";
  /** The rule's bound, such as the most characters allowed. */
  limit?: number;
}

/**
 * How a create or change ended. The backend decides each of these; anything
 * else it answers is an error the page reports.
 */
export type ChangeOutcome =
  | { ok: true; project: Project }
  | { ok: false; reason: "invalid"; problems: FieldProblem[] }
  | { ok: false; reason: "stale" }
  | { ok: false; reason: "denied" };

/** The caller's projects in the backend, as their session token names them. */
export interface Projects {
  page(cursor?: string): Promise<ProjectPage>;
  /** The project, or null when the caller's organisation has none with this ID. */
  find(id: string): Promise<Project | null>;
  /** Creates once per idempotency key, however often it is sent. */
  create(input: ProjectInput, idempotencyKey: string): Promise<ChangeOutcome>;
  /** Changes the project if it is still at the version the caller read. */
  update(
    id: string,
    version: number,
    input: ProjectInput,
  ): Promise<ChangeOutcome>;
}
