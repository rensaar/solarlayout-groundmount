import "server-only";
import { fieldMessage, outcomeMessage } from "@/application/equipment/view";
import type { Catalog, EquipmentKind } from "@/domain/equipment";
import { messages } from "@/lib/messages";
import {
  importSchema,
  itemIdPattern,
  kindSchema,
  reviseSchema,
  uploadRequestSchema,
  versionSchema,
} from "@/lib/validation/equipment";
import * as equipment from "./equipment";

// The steps behind the catalog's Server Actions, for 1 catalog each: the
// app's actions call them for the organisation's catalog, the admin
// console's for the global one. Each checks the shape of its input with
// Zod, then hands it to the backend, which reads the file, applies the rules
// and checks the caller's right again. Each answers with the catalog's
// words for what went wrong, never the server's.

const w = messages.equipment;

/** What a step answered: done, or the words that say why not. */
export type StepResult<T = undefined> =
  { ok: true; value: T } | { ok: false; message: string };

export interface UploadTarget {
  key: string;
  url: string;
  headers: Record<string, string>;
}

/** The item a step changed, for the action to open or refresh it. */
export interface ItemRef {
  kind: EquipmentKind;
  id: string;
}

export interface ItemFormState {
  message?: string;
}

const failed = (message: string): { ok: false; message: string } => ({
  ok: false,
  message,
});

/** Signs a PUT of the file to the catalog's storage, for the browser. */
export async function startUpload(
  catalog: Catalog,
  denied: string,
  request: unknown,
): Promise<StepResult<UploadTarget>> {
  const parsed = uploadRequestSchema.safeParse(request);
  if (!parsed.success) return failed(messages.states.pageNotLoadedDetail);
  const { fileName, sizeBytes } = parsed.data;
  const outcome = await equipment.startUpload(catalog, fileName, sizeBytes);
  if (outcome.ok) {
    const { key, url, headers } = outcome.upload;
    return { ok: true, value: { key, url, headers } };
  }
  return failed(
    outcome.reason === "denied" ? denied : fieldMessage(outcome.problems, w),
  );
}

/** Imports an uploaded file as a new item of the catalog. */
export async function importFile(
  catalog: Catalog,
  denied: string,
  request: unknown,
): Promise<StepResult<ItemRef>> {
  const parsed = importSchema.safeParse(request);
  if (!parsed.success) return failed(messages.states.pageNotLoadedDetail);
  const { kind, key, fileName, idempotencyKey } = parsed.data;
  const outcome = await equipment.importFile(
    kind,
    catalog,
    { key, fileName },
    idempotencyKey,
  );
  if (!outcome.ok) return failed(outcomeMessage(kind, outcome, w, denied));
  return { ok: true, value: { kind, id: outcome.item.id } };
}

/** Adds an uploaded file as the item's next revision. */
export async function reviseItem(
  catalog: Catalog,
  denied: string,
  request: unknown,
): Promise<StepResult<ItemRef>> {
  const parsed = reviseSchema.safeParse(request);
  if (!parsed.success || !itemIdPattern(parsed.data.kind).test(parsed.data.id))
    return failed(w.upload.stale);
  const { kind, id, version, key, fileName } = parsed.data;
  const outcome = await equipment.reviseItem(kind, catalog, id, version, {
    key,
    fileName,
  });
  if (!outcome.ok) return failed(outcomeMessage(kind, outcome, w, denied));
  return { ok: true, value: { kind, id } };
}

/** Archives an item from the version the page showed. */
export async function archiveItem(
  catalog: Catalog,
  denied: string,
  form: FormData,
): Promise<StepResult<ItemRef>> {
  const kind = kindSchema.safeParse(form.get("kind"));
  const version = versionSchema.safeParse(form.get("version"));
  const id = form.get("id");
  if (
    !kind.success ||
    !version.success ||
    typeof id !== "string" ||
    !itemIdPattern(kind.data).test(id)
  )
    return failed(w.upload.stale);
  const outcome = await equipment.archiveItem(
    kind.data,
    catalog,
    id,
    version.data,
  );
  if (!outcome.ok) return failed(outcomeMessage(kind.data, outcome, w, denied));
  return { ok: true, value: { kind: kind.data, id } };
}
