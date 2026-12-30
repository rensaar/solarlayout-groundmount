import type { Route } from "next";
import type { EquipmentKind } from "@/domain/equipment";
import type { ProjectState } from "@/domain/project";

// Typed routes check a literal address against the app's routes, but not
// one built from a variable segment such as the equipment kind. These
// helpers build each equipment address in 1 place, from the route's own
// segments, and say it is a route.

/** A catalog's list: /equipment/[kind]. */
export const kindPath = (kind: EquipmentKind) => `/equipment/${kind}` as Route;

/** An item's page: /equipment/[kind]/[itemId]. */
export const itemPath = (kind: EquipmentKind, id: string) =>
  `/equipment/${kind}/${id}` as Route;

/** The import of a file: /equipment/[kind]/import. */
export const importPath = (kind: EquipmentKind) =>
  `/equipment/${kind}/import` as Route;

/** The admin console's home: /admin. */
export const ADMIN_HOME = "/admin" as Route;

/**
 * Which catalog screens: an organisation's, in the app, or the global
 * catalog's, in the staff admin console. A plain value, so it can reach a
 * client component; each screen's addresses follow from it.
 */
export type Scope = "tenant" | "admin";

export interface CatalogRoutes {
  list(kind: EquipmentKind): Route;
  item(kind: EquipmentKind, id: string): Route;
  import(kind: EquipmentKind): Route;
}

export const catalogRoutes: Record<Scope, CatalogRoutes> = {
  tenant: { list: kindPath, item: itemPath, import: importPath },
  admin: {
    list: (kind) => `/admin/equipment/${kind}` as Route,
    item: (kind, id) => `/admin/equipment/${kind}/${id}` as Route,
    import: (kind) => `/admin/equipment/${kind}/import` as Route,
  },
};

/** The projects list, at the tab of a state: /projects, /projects?state=archived. */
export const projectsPath = (state: ProjectState) =>
  (state === "archived" ? "/projects?state=archived" : "/projects") as Route;

/** A project's page: /projects/[projectId]. */
export const projectPath = (projectId: string) =>
  `/projects/${projectId}` as Route;

/** A project's page, with the cursor in its name: /projects/[projectId]?edit. */
export const editProjectPath = (projectId: string) =>
  `${projectPath(projectId)}?edit` as Route;

/** The review of an import: /projects/[projectId]/imports/[importId]. */
export const reviewPath = (projectId: string, importId: string) =>
  `/projects/${projectId}/imports/${importId}` as Route;

/** Edit site, at 1 plot or obstacle of the draft: /projects/[projectId]/imports/[importId]?shape=3. */
export const editShapePath = (
  projectId: string,
  importId: string,
  place: number,
) => `${reviewPath(projectId, importId)}?shape=${String(place)}` as Route;

/** A project's page after an import made this revision: /projects/[projectId]?confirmed=2. */
export const confirmedPath = (projectId: string, revision: number) =>
  `${projectPath(projectId)}?confirmed=${String(revision)}` as Route;

/** A project's site page: /projects/[projectId]/site. */
export const sitePath = (projectId: string) =>
  `/projects/${projectId}/site` as Route;

/** Where the answers for 2 plots of a draft that overlap are read: a request, not a page. */
export const overlapAnswersPath = (
  projectId: string,
  importId: string,
  [place, otherPlace]: readonly [number, number],
) =>
  `/projects/${projectId}/imports/${importId}/overlap-answers/${place}/${otherPlace}`;

/** Where a draft's buildable area is read: a request, not a page. */
export const buildablePath = (projectId: string, importId: string) =>
  `/projects/${projectId}/imports/${importId}/buildable-area-preview`;
