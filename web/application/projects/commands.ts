import type {
  Contract,
  ProjectDetails,
  ProjectInput,
  ProjectRef,
} from "@/domain/project";
import type { ChangeOutcome, Projects } from "./ports";

/** Creates a project; a retry with the same key creates nothing more. */
export async function createProject(
  projects: Projects,
  input: ProjectInput,
  idempotencyKey: string,
): Promise<ChangeOutcome> {
  return projects.create(input, idempotencyKey);
}

/** Changes a project's basic information; its contract stays. */
export async function updateDetails(
  projects: Projects,
  project: ProjectRef,
  details: ProjectDetails,
): Promise<ChangeOutcome> {
  return projects.updateDetails(project, details);
}

/** Changes a project's contract; its basic information stays. */
export async function updateContract(
  projects: Projects,
  project: ProjectRef,
  contract: Contract,
): Promise<ChangeOutcome> {
  return projects.updateContract(project, contract);
}

export async function archiveProject(
  projects: Projects,
  project: ProjectRef,
): Promise<ChangeOutcome> {
  return projects.archive(project);
}

export async function restoreProject(
  projects: Projects,
  project: ProjectRef,
): Promise<ChangeOutcome> {
  return projects.restore(project);
}

export async function deleteProject(
  projects: Projects,
  project: ProjectRef,
): Promise<ChangeOutcome<object>> {
  return projects.delete(project);
}
