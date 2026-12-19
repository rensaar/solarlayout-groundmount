import type { Catalog, EquipmentKind } from "@/domain/equipment";
import type { Equipment } from "./ports";

/** A page of a catalog's items in use, newest first. */
export async function itemPage<K extends EquipmentKind>(
  equipment: Equipment,
  kind: K,
  catalog: Catalog,
  cursor?: string,
) {
  return equipment.page(kind, catalog, cursor);
}

/** 1 item, or null when neither catalog the caller reads has this ID. */
export async function item<K extends EquipmentKind>(
  equipment: Equipment,
  kind: K,
  id: string,
) {
  return equipment.find(kind, id);
}

/** 1 revision of an item, as a design that pins it reads it. */
export async function revision<K extends EquipmentKind>(
  equipment: Equipment,
  kind: K,
  id: string,
  number: number,
) {
  return equipment.revision(kind, id, number);
}

/** The most bytes a file may have, for the page to show before an upload. */
export async function fileLimit(equipment: Equipment) {
  return equipment.fileLimit();
}
