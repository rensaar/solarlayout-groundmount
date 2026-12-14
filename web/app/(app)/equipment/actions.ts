"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { formatFileSize } from "@rensaar/ui";
import type {
  FieldProblem,
  ItemOutcome,
  UploadOutcome,
} from "@/application/equipment/ports";
import { fill } from "@/application/projects/view";
import type { Catalog, EquipmentKind } from "@/domain/equipment";
import { messages } from "@/lib/messages";
import { itemPath } from "@/lib/routes";
import {
  catalogSchema,
  idempotencyKeySchema,
  importSchema,
  itemIdPattern,
  kindSchema,
  reviseSchema,
  uploadRequestSchema,
  versionSchema,
} from "@/lib/validation/equipment";
import * as equipment from "@/server/equipment";

// Server Actions are public endpoints: each checks the shape of its input
// with Zod, then hands it to the backend, which reads the file, applies the
// rules and checks the caller's permission again. Each answers with the
// catalog's words for what went wrong, never the server's.

const u = messages.equipment.upload;

/** What a step answered: done, or the words that say why not. */
export type StepResult<T = undefined> =
  { ok: true; value: T } | { ok: false; message: string };

const failed = (message: string): { ok: false; message: string } => ({
  ok: false,
  message,
});

export interface UploadTarget {
  key: string;
  url: string;
  headers: Record<string, string>;
}

/** Signs a PUT of the file to storage, for the browser to send it. */
export async function startUpload(
  request: unknown,
): Promise<StepResult<UploadTarget>> {
  const parsed = uploadRequestSchema.safeParse(request);
  if (!parsed.success) return failed(messages.states.pageNotLoadedDetail);
  const { catalog, fileName, sizeBytes } = parsed.data;
  const outcome: UploadOutcome = await equipment.startUpload(
    catalog,
    fileName,
    sizeBytes,
  );
  if (outcome.ok) {
    const { key, url, headers } = outcome.upload;
    return { ok: true, value: { key, url, headers } };
  }
  return failed(
    outcome.reason === "denied"
      ? denied(catalog)
      : fieldMessage(outcome.problems),
  );
}

/** Imports an uploaded file as a new item, then opens it. */
export async function importFile(request: unknown): Promise<StepResult> {
  const parsed = importSchema.safeParse(request);
  if (!parsed.success) return failed(messages.states.pageNotLoadedDetail);
  const { kind, catalog, key, fileName, idempotencyKey } = parsed.data;
  const outcome = await equipment.importFile(
    kind,
    catalog,
    { key, fileName },
    idempotencyKey,
  );
  if (!outcome.ok) return failed(outcomeMessage(kind, catalog, outcome));
  redirect(itemPath(kind, outcome.item.id));
}

/** Adds an uploaded file as the item's next revision. */
export async function reviseItem(request: unknown): Promise<StepResult> {
  const parsed = reviseSchema.safeParse(request);
  if (!parsed.success || !itemIdPattern(parsed.data.kind).test(parsed.data.id))
    return failed(u.stale);
  const { kind, catalog, id, version, key, fileName } = parsed.data;
  const outcome = await equipment.reviseItem(kind, catalog, id, version, {
    key,
    fileName,
  });
  if (!outcome.ok) return failed(outcomeMessage(kind, catalog, outcome));
  revalidatePath(itemPath(kind, id));
  return { ok: true, value: undefined };
}

export interface ItemFormState {
  message?: string;
}

/** Copies a global item into the organisation's catalog, then opens the copy. */
export async function copyItem(
  _previous: ItemFormState,
  form: FormData,
): Promise<ItemFormState> {
  const kind = kindSchema.safeParse(form.get("kind"));
  const source = form.get("source");
  const key = idempotencyKeySchema.safeParse(form.get("idempotencyKey"));
  if (
    !kind.success ||
    !key.success ||
    typeof source !== "string" ||
    !itemIdPattern(kind.data).test(source)
  )
    return { message: u.stale };
  const outcome = await equipment.copyItem(kind.data, source, key.data);
  if (!outcome.ok)
    return { message: outcomeMessage(kind.data, "tenant", outcome) };
  redirect(itemPath(kind.data, outcome.item.id));
}

/** Archives an item from the version the page showed. */
export async function archiveItem(
  _previous: ItemFormState,
  form: FormData,
): Promise<ItemFormState> {
  const kind = kindSchema.safeParse(form.get("kind"));
  const catalog = catalogSchema.safeParse(form.get("catalog"));
  const version = versionSchema.safeParse(form.get("version"));
  const id = form.get("id");
  if (
    !kind.success ||
    !catalog.success ||
    !version.success ||
    typeof id !== "string" ||
    !itemIdPattern(kind.data).test(id)
  )
    return { message: u.stale };
  const outcome = await equipment.archiveItem(
    kind.data,
    catalog.data,
    id,
    version.data,
  );
  if (!outcome.ok)
    return { message: outcomeMessage(kind.data, catalog.data, outcome) };
  redirect(itemPath(kind.data, id));
}

function denied(catalog: Catalog): string {
  return catalog === "global" ? u.deniedGlobal : u.denied;
}

/** The first broken rule, in the catalog's words: a file too large, mostly. */
function fieldMessage(problems: FieldProblem[]): string {
  const tooLarge = problems.find((p) => p.code === "too-large");
  if (tooLarge)
    return fill(u.tooLarge, { limit: formatFileSize(tooLarge.limit ?? 0) });
  return u.notFound;
}

function outcomeMessage<S>(
  kind: EquipmentKind,
  catalog: Catalog,
  outcome: Exclude<ItemOutcome<S>, { ok: true }>,
): string {
  switch (outcome.reason) {
    case "file": {
      const values = outcome.values.join(", ");
      switch (outcome.problem) {
        case "equipment-file-wrong-kind":
          return messages.equipment.kinds[kind].wrongKind;
        case "equipment-file-incomplete":
          return fill(u.incomplete, { values });
        case "equipment-file-invalid":
          return fill(u.invalid, { values });
        case "equipment-file-not-found":
          return u.notFound;
      }
      break;
    }
    case "invalid":
      return fieldMessage(outcome.problems);
    case "archived":
      return u.archived;
    case "stale":
      return u.stale;
    case "denied":
      return denied(catalog);
  }
  return u.notFound;
}
