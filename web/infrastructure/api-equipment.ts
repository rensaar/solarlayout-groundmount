import type { ApiClient } from "@solarlayout/api-client";
import type {
  Equipment,
  FieldProblem,
  FileProblem,
  ItemOutcome,
  UploadOutcome,
} from "@/application/equipment/ports";
import type {
  Catalog,
  EquipmentItem,
  EquipmentKind,
  Revision,
} from "@/domain/equipment";
import { ApiError } from "./api-error";

// The catalog through the client generated from
// contracts/equipment-catalog.yaml. The contract gives PV modules and
// inverters the same operations, differing only in the path segment, so
// each call is written once against the PV module paths and `at` swaps in
// the kind's segment. The path parameter keeps its PV module name: the
// client fills the template it is given. The tests check both kinds' URLs.

const at = <P extends string>(kind: EquipmentKind, path: P): P =>
  path.replace("pv-modules", kind) as P;

/** Tenant changes, or the global catalog's under /v1/admin (staff only). */
const base = (catalog: Catalog) =>
  catalog === "global" ? "/v1/admin/equipment" : "/v1/equipment";

const FILE_PROBLEMS: readonly string[] = [
  "equipment-file-not-found",
  "equipment-file-wrong-kind",
  "equipment-file-incomplete",
  "equipment-file-invalid",
] satisfies FileProblem[];

const PROBLEM = "urn:solarlayout:problem:";

export function apiEquipment(client: ApiClient): Equipment {
  const api = client.equipmentCatalog;
  return {
    async page(kind, catalog, cursor) {
      const { data, error, response } = await api.GET(
        at(kind, "/v1/equipment/pv-modules"),
        { params: { query: { catalog, cursor } } },
      );
      if (data === undefined) throw new ApiError(response.status, error);
      return {
        items: data.items as unknown as EquipmentItem<never>[],
        nextCursor: cursorOf(data.next),
      };
    },

    async find(kind, id) {
      const { data, error, response } = await api.GET(
        at(kind, "/v1/equipment/pv-modules/{pvModuleId}"),
        { params: { path: { pvModuleId: id } } },
      );
      if (response.status === 404) return null;
      if (data === undefined) throw new ApiError(response.status, error);
      return data as unknown as EquipmentItem<never>;
    },

    async revision(kind, id, number) {
      const { data, error, response } = await api.GET(
        at(kind, "/v1/equipment/pv-modules/{pvModuleId}/revisions/{number}"),
        { params: { path: { pvModuleId: id, number } } },
      );
      if (response.status === 404) return null;
      if (data === undefined) throw new ApiError(response.status, error);
      return data as unknown as Revision<never>;
    },

    async fileLimit() {
      const { data, error, response } = await api.GET(
        "/v1/equipment/uploads/limits",
      );
      if (data === undefined) throw new ApiError(response.status, error);
      return data.maxSizeBytes;
    },

    async startUpload(catalog, fileName, sizeBytes): Promise<UploadOutcome> {
      const body = { fileName, sizeBytes };
      const { data, error, response } =
        catalog === "global"
          ? await api.POST("/v1/admin/equipment/uploads", { body })
          : await api.POST("/v1/equipment/uploads", { body });
      if (data !== undefined) return { ok: true, upload: data };
      const problems = fieldProblems(error);
      if (response.status === 422 && problems.length > 0)
        return { ok: false, reason: "invalid", problems };
      if (response.status === 403) return { ok: false, reason: "denied" };
      throw new ApiError(response.status, error);
    },

    async importFile(kind, catalog, file, idempotencyKey) {
      const { data, error, response } = await api.POST(
        at(kind, `${base(catalog)}/pv-modules` as "/v1/equipment/pv-modules"),
        {
          body: file,
          params: { header: { "Idempotency-Key": idempotencyKey } },
        },
      );
      return outcome(data, error, response);
    },

    async revise(kind, catalog, id, version, file) {
      const { data, error, response } = await api.POST(
        at(
          kind,
          `${base(catalog)}/pv-modules/{pvModuleId}/revisions` as "/v1/equipment/pv-modules/{pvModuleId}/revisions",
        ),
        {
          body: file,
          params: {
            path: { pvModuleId: id },
            header: { "If-Match": etag(version) },
          },
        },
      );
      return outcome(data, error, response);
    },

    async copy(kind, source, idempotencyKey) {
      const { data, error, response } = await api.POST(
        at(kind, "/v1/equipment/pv-modules/copies"),
        {
          body: { source },
          params: { header: { "Idempotency-Key": idempotencyKey } },
        },
      );
      return outcome(data, error, response);
    },

    async archive(kind, catalog, id, version) {
      const { data, error, response } = await api.POST(
        at(
          kind,
          `${base(catalog)}/pv-modules/{pvModuleId}/archive` as "/v1/equipment/pv-modules/{pvModuleId}/archive",
        ),
        {
          params: {
            path: { pvModuleId: id },
            header: { "If-Match": etag(version) },
          },
        },
      );
      return outcome(data, error, response);
    },
  };
}

const etag = (version: number) => `"${String(version)}"`;

// The answers a person can act on become outcomes; any other is an error.
function outcome<S>(
  data: unknown,
  error: unknown,
  response: Response,
): ItemOutcome<S> {
  if (data !== undefined) return { ok: true, item: data as EquipmentItem<S> };
  const type = problemType(error);
  if (response.status === 422 && type && FILE_PROBLEMS.includes(type))
    return {
      ok: false,
      reason: "file",
      problem: type as FileProblem,
      values: valuesOf(error),
    };
  const problems = fieldProblems(error);
  if (response.status === 422 && problems.length > 0)
    return { ok: false, reason: "invalid", problems };
  if (response.status === 409 && type === "item-archived")
    return { ok: false, reason: "archived" };
  if (response.status === 412) return { ok: false, reason: "stale" };
  if (response.status === 403) return { ok: false, reason: "denied" };
  throw new ApiError(response.status, error);
}

const field = (error: unknown, name: string): unknown =>
  typeof error === "object" && error !== null && name in error
    ? (error as Record<string, unknown>)[name]
    : undefined;

/** The problem's catalog code: urn:solarlayout:problem:<code>. */
function problemType(error: unknown): string | undefined {
  const type = field(error, "type");
  return typeof type === "string" && type.startsWith(PROBLEM)
    ? type.slice(PROBLEM.length)
    : undefined;
}

function valuesOf(error: unknown): string[] {
  const values = field(error, "values");
  return Array.isArray(values)
    ? values.filter((v): v is string => typeof v === "string")
    : [];
}

function fieldProblems(error: unknown): FieldProblem[] {
  const errors = field(error, "errors");
  return Array.isArray(errors) ? (errors as FieldProblem[]) : [];
}

// The API's next page is a path; the web app keeps only its cursor.
function cursorOf(next: string | undefined): string | undefined {
  if (next === undefined) return undefined;
  return (
    new URL(next, "http://api.invalid").searchParams.get("cursor") ?? undefined
  );
}
