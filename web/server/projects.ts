import "server-only";
import * as commands from "@/application/projects/commands";
import * as queries from "@/application/projects/queries";
import type { ProjectInput } from "@/domain/project";
import { apiProjects } from "@/infrastructure/api-projects";
import { signedInClient } from "./session";
import { getMe } from "./tenancy";

// The composition root for the project context. Every call reads the
// caller's session token afresh.

const projects = async () => apiProjects(await signedInClient());

export async function getProjectPage(cursor?: string) {
  return queries.projectPage(await projects(), cursor);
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

export async function updateProject(
  id: string,
  version: number,
  input: ProjectInput,
) {
  return commands.updateProject(await projects(), id, version, input);
}

/**
 * What the caller's role lets them do with projects, from the permissions
 * the backend grants. It only decides which controls to show: the backend
 * checks each request again.
 */
export async function getProjectRights() {
  const { permissions } = await getMe();
  return {
    create: permissions.includes("project:create"),
    update: permissions.includes("project:update"),
  };
}
