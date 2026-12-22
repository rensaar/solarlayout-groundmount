import "server-only";
import * as commands from "@/application/projects/commands";
import * as queries from "@/application/projects/queries";
import type {
  Contract,
  ProjectDetails,
  ProjectInput,
  ProjectRef,
  ProjectState,
} from "@/domain/project";
import { apiProjects } from "@/infrastructure/api-projects";
import { signedInClient } from "./session";

// The composition root for the project context. Every call reads the
// caller's session token afresh.

const projects = async () => apiProjects(await signedInClient());

export async function getProjectPage(state: ProjectState, cursor?: string) {
  return queries.projectPage(await projects(), state, cursor);
}

export async function hasArchivedProject() {
  return queries.hasArchived(await projects());
}

export async function getProject(id: string) {
  return queries.project(await projects(), id);
}

export async function createProject(
  input: ProjectInput,
  idempotencyKey: string,
) {
  return commands.createProject(await projects(), input, idempotencyKey);
}

export async function updateDetails(
  project: ProjectRef,
  details: ProjectDetails,
) {
  return commands.updateDetails(await projects(), project, details);
}

export async function updateContract(project: ProjectRef, contract: Contract) {
  return commands.updateContract(await projects(), project, contract);
}

export async function archiveProject(project: ProjectRef) {
  return commands.archiveProject(await projects(), project);
}

export async function restoreProject(project: ProjectRef) {
  return commands.restoreProject(await projects(), project);
}

export async function deleteProject(project: ProjectRef) {
  return commands.deleteProject(await projects(), project);
}
