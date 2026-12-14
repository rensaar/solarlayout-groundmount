import type { Project, ProjectPage } from "@/domain/project";
import type { Projects } from "./ports";

/** A page of the caller's projects, newest first. */
export async function projectPage(
  projects: Projects,
  cursor?: string,
): Promise<ProjectPage> {
  return projects.page(cursor);
}

/** 1 project, or null when the caller's organisation has none with this ID. */
export async function project(
  projects: Projects,
  id: string,
): Promise<Project | null> {
  return projects.find(id);
}
