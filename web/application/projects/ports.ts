import type {
  Contract,
  Project,
  ProjectDetails,
  ProjectInput,
  ProjectPage,
  ProjectRef,
  ProjectState,
} from "@/domain/project";

/** A rule the backend found broken, by the field it concerns. */
export interface FieldProblem {
  field: string;
  code: "required" | "blank" | "too-long" | "not-positive" | "invalid";
  /** The rule's bound, such as the most characters allowed. */
  limit?: number;
}

/**
 * Why a project did not change: someone changed it first ("stale"), its state
 * does not allow it, it is gone, or the caller may not.
 */
export type Refusal =
  "stale" | "archived" | "not-archived" | "not-found" | "denied";

/**
 * How a create or change ended. The backend decides each of these; anything
 * else it answers is an error the page reports.
 */
export type ChangeOutcome<T = { project: Project }> =
  | ({ ok: true } & T)
  | { ok: false; reason: "invalid"; problems: FieldProblem[] }
  | { ok: false; reason: Refusal };

/** The caller's projects in the backend, as their session token names them. */
export interface Projects {
  page(
    state: ProjectState,
    options?: { cursor?: string; limit?: number },
  ): Promise<ProjectPage>;
  /** The project, or null when the caller's organisation has none with this ID. */
  find(id: string): Promise<Project | null>;
  /** Creates once per idempotency key, however often it is sent. */
  create(input: ProjectInput, idempotencyKey: string): Promise<ChangeOutcome>;
  // Each of these changes the project only while it is at the version that
  // the caller read.
  updateDetails(
    project: ProjectRef,
    details: ProjectDetails,
  ): Promise<ChangeOutcome>;
  /** Replaces the contract: a value left out is cleared. */
  updateContract(
    project: ProjectRef,
    contract: Contract,
  ): Promise<ChangeOutcome>;
  archive(project: ProjectRef): Promise<ChangeOutcome>;
  restore(project: ProjectRef): Promise<ChangeOutcome>;
  delete(project: ProjectRef): Promise<ChangeOutcome<object>>;
}
