import type { Project, ProjectPage, ProjectState } from "@/domain/project";
import type { Projects } from "./ports";

/** A page of the caller's active or archived projects, newest first. */
export async function projectPage(
  projects: Projects,
  state: ProjectState,
  cursor?: string,
): Promise<ProjectPage> {
  return projects.page(state, { cursor });
}

/** Whether the caller's organisation has an archived project. */
export async function hasArchived(projects: Projects): Promise<boolean> {
  return (await projects.page("archived", { limit: 1 })).items.length > 0;
}

/** 1 project, or null when the caller's organisation has none with this ID. */
export async function project(
  projects: Projects,
  id: string,
): Promise<Project | null> {
  return projects.find(id);
}
