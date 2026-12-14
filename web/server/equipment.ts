import "server-only";
import * as commands from "@/application/equipment/commands";
import type { FileRef } from "@/application/equipment/ports";
import * as queries from "@/application/equipment/queries";
import type { Catalog, EquipmentKind } from "@/domain/equipment";
import { apiEquipment } from "@/infrastructure/api-equipment";
import { signedInClient } from "./session";
import { getMe } from "./tenancy";

// The composition root for the equipment catalog. Every call reads the
// caller's session token afresh.

const equipment = async () => apiEquipment(await signedInClient());

export async function getItemPage<K extends EquipmentKind>(
  kind: K,
  catalog: Catalog,
  cursor?: string,
) {
  return queries.itemPage(await equipment(), kind, catalog, cursor);
}

export async function getItem<K extends EquipmentKind>(kind: K, id: string) {
  return queries.item(await equipment(), kind, id);
}

export async function getRevision<K extends EquipmentKind>(
  kind: K,
  id: string,
  number: number,
) {
  return queries.revision(await equipment(), kind, id, number);
}

export async function startUpload(
  catalog: Catalog,
  fileName: string,
  sizeBytes: number,
) {
  return commands.startUpload(await equipment(), catalog, fileName, sizeBytes);
}

export async function importFile(
  kind: EquipmentKind,
  catalog: Catalog,
  file: FileRef,
  idempotencyKey: string,
) {
  return commands.importFile(
    await equipment(),
    kind,
    catalog,
    file,
    idempotencyKey,
  );
}

export async function reviseItem(
  kind: EquipmentKind,
  catalog: Catalog,
  id: string,
  version: number,
  file: FileRef,
) {
  return commands.revise(await equipment(), kind, catalog, id, version, file);
}

export async function copyItem(
  kind: EquipmentKind,
  source: string,
  idempotencyKey: string,
) {
  return commands.copy(await equipment(), kind, source, idempotencyKey);
}

export async function archiveItem(
  kind: EquipmentKind,
  catalog: Catalog,
  id: string,
  version: number,
) {
  return commands.archive(await equipment(), kind, catalog, id, version);
}

/**
 * What the caller may do with equipment, from the permissions the backend
 * grants and its staff claim. It only decides which controls to show: the
 * backend checks each request again.
 */
export async function getEquipmentRights() {
  const { permissions, staff } = await getMe();
  return {
    /** Import, revise, copy into and archive the organisation's catalog. */
    manage: permissions.includes("equipment:manage"),
    /** The same for the global catalog. */
    manageGlobal: staff,
  };
}
