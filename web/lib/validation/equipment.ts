import { z } from "zod";
import { EQUIPMENT_KINDS, type EquipmentKind } from "@/domain/equipment";

// The shapes the catalog's Server Actions take from the browser, checked
// because input from a browser is untrusted. The rules a file or an item
// follows are the backend's: it answers with problems.

export const kindSchema = z.enum(EQUIPMENT_KINDS);

export const catalogSchema = z.enum(["tenant", "global"]);

const PREFIX: Record<EquipmentKind, string> = {
  "pv-modules": "modl",
  inverters: "invrt",
};

/** An item's TypeID for its kind, as the contract writes it. */
export function itemIdPattern(kind: EquipmentKind): RegExp {
  return new RegExp(`^${PREFIX[kind]}_[0-9a-z]{26}$`);
}

/** The most bytes a PVsyst file may have, as the backend enforces (256 KiB). */
export const MAX_FILE_BYTES = 256 * 1024;

export const uploadRequestSchema = z.object({
  kind: kindSchema,
  catalog: catalogSchema,
  fileName: z.string().min(1).max(255),
  sizeBytes: z.number().int().positive(),
});

export const fileRefSchema = z.object({
  key: z.string().min(1).max(400),
  fileName: z.string().min(1).max(255),
});

/** 1 to 255 visible ASCII characters, as the contract asks. */
export const idempotencyKeySchema = z.string().regex(/^[\x21-\x7E]{1,255}$/);

export const versionSchema = z.coerce.number().int().min(0);

/** An import: the uploaded file, and the catalog and kind it becomes an item of. */
export const importSchema = fileRefSchema.extend({
  kind: kindSchema,
  catalog: catalogSchema,
  idempotencyKey: idempotencyKeySchema,
});

/** A revision: the uploaded file, and the item at the version the page read. */
export const reviseSchema = fileRefSchema.extend({
  kind: kindSchema,
  catalog: catalogSchema,
  id: z.string(),
  version: versionSchema,
});
