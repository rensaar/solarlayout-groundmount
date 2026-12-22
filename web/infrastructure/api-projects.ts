import type { ApiClient } from "@solarlayout/api-client";
import type {
  ChangeOutcome,
  FieldProblem,
  Projects,
} from "@/application/projects/ports";
import type { Project, ProjectRef } from "@/domain/project";
import { ApiError, problemCode } from "./api-error";

/** The caller's projects through the client generated from contracts/project.yaml. */
export function apiProjects(client: ApiClient): Projects {
  const api = client.project;
  const at = ({ id, version }: ProjectRef) => ({
    path: { projectId: id },
    header: { "If-Match": `"${String(version)}"` },
  });
  return {
    async page(state, options) {
      const { data, error, response } = await api.GET("/v1/projects", {
        params: { query: { state, ...options } },
      });
      if (data === undefined) throw new ApiError(response.status, error);
      return { items: data.items, nextCursor: cursorOf(data.next) };
    },

    async find(id) {
      const { data, error, response } = await api.GET(
        "/v1/projects/{projectId}",
        { params: { path: { projectId: id } } },
      );
      if (response.status === 404) return null;
      if (data === undefined) throw new ApiError(response.status, error);
      return data;
    },

    async create(input, idempotencyKey) {
      const { data, error, response } = await api.POST("/v1/projects", {
        body: input,
        params: { header: { "Idempotency-Key": idempotencyKey } },
      });
      return outcome(data, error, response);
    },

    async updateDetails(project, details) {
      const { data, error, response } = await api.PUT(
        "/v1/projects/{projectId}",
        { body: details, params: at(project) },
      );
      return outcome(data, error, response);
    },

    async updateContract(project, contract) {
      const { data, error, response } = await api.PUT(
        "/v1/projects/{projectId}/contract",
        { body: contract, params: at(project) },
      );
      return outcome(data, error, response);
    },

    async archive(project) {
      const { data, error, response } = await api.POST(
        "/v1/projects/{projectId}/archive",
        { params: at(project) },
      );
      return outcome(data, error, response);
    },

    async restore(project) {
      const { data, error, response } = await api.POST(
        "/v1/projects/{projectId}/restore",
        { params: at(project) },
      );
      return outcome(data, error, response);
    },

    async delete(project) {
      const { error, response } = await api.DELETE("/v1/projects/{projectId}", {
        params: at(project),
      });
      return response.ok ? { ok: true } : refused(error, response);
    },
  };
}

type Refused = Extract<ChangeOutcome, { ok: false }>;

// The answers a person can act on become outcomes; any other is an error.
function outcome(
  data: Project | undefined,
  error: unknown,
  response: Response,
): ChangeOutcome {
  return data !== undefined
    ? { ok: true, project: data }
    : refused(error, response);
}

function refused(error: unknown, response: Response): Refused {
  const problems = fieldProblems(error);
  if (response.status === 422 && problems.length > 0)
    return { ok: false, reason: "invalid", problems };
  const code = problemCode(error);
  if (response.status === 409 && code === "project-archived")
    return { ok: false, reason: "archived" };
  if (response.status === 409 && code === "project-not-archived")
    return { ok: false, reason: "not-archived" };
  if (response.status === 404) return { ok: false, reason: "not-found" };
  if (response.status === 412) return { ok: false, reason: "stale" };
  if (response.status === 403) return { ok: false, reason: "denied" };
  throw new ApiError(response.status, error);
}

function fieldProblems(error: unknown): FieldProblem[] {
  if (typeof error !== "object" || error === null || !("errors" in error))
    return [];
  const errors = (error as { errors?: unknown }).errors;
  return Array.isArray(errors) ? (errors as FieldProblem[]) : [];
}

// The API's next page is a path; the web app keeps only its cursor.
function cursorOf(next: string | undefined): string | undefined {
  if (next === undefined) return undefined;
  return (
    new URL(next, "http://api.invalid").searchParams.get("cursor") ?? undefined
  );
}
