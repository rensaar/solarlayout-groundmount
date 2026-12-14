import type { Route } from "next";
import type { EquipmentKind } from "@/domain/equipment";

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
