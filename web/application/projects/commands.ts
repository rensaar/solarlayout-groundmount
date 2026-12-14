import type { ProjectInput } from "@/domain/project";
import type { ChangeOutcome, Projects } from "./ports";

/** Creates a project; a retry with the same key creates nothing more. */
export async function createProject(
  projects: Projects,
  input: ProjectInput,
  idempotencyKey: string,
): Promise<ChangeOutcome> {
  return projects.create(input, idempotencyKey);
}

/** Changes a project from the version the caller read. */
export async function updateProject(
  projects: Projects,
  id: string,
  version: number,
  input: ProjectInput,
): Promise<ChangeOutcome> {
  return projects.update(id, version, input);
}
