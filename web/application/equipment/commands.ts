import type { Catalog, EquipmentKind } from "@/domain/equipment";
import type { Equipment, FileRef } from "./ports";

/** Where to send a file before it is imported. */
export async function startUpload(
  equipment: Equipment,
  catalog: Catalog,
  fileName: string,
  sizeBytes: number,
) {
  return equipment.startUpload(catalog, fileName, sizeBytes);
}

/** Makes an item from an uploaded file; a retry with the same key makes 1. */
export async function importFile<K extends EquipmentKind>(
  equipment: Equipment,
  kind: K,
  catalog: Catalog,
  file: FileRef,
  idempotencyKey: string,
) {
  return equipment.importFile(kind, catalog, file, idempotencyKey);
}

/** Adds the next revision from an uploaded file. */
export async function revise<K extends EquipmentKind>(
  equipment: Equipment,
  kind: K,
  catalog: Catalog,
  id: string,
  version: number,
  file: FileRef,
) {
  return equipment.revise(kind, catalog, id, version, file);
}

/** Copies a global item into the caller's catalog. */
export async function copy<K extends EquipmentKind>(
  equipment: Equipment,
  kind: K,
  source: string,
  idempotencyKey: string,
) {
  return equipment.copy(kind, source, idempotencyKey);
}

/** Archives an item; its revisions stay readable. */
export async function archive<K extends EquipmentKind>(
  equipment: Equipment,
  kind: K,
  catalog: Catalog,
  id: string,
  version: number,
) {
  return equipment.archive(kind, catalog, id, version);
}
