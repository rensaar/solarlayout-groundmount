"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { outcomeMessage } from "@/application/equipment/view";
import { messages } from "@/lib/messages";
import { itemPath } from "@/lib/routes";
import {
  idempotencyKeySchema,
  itemIdPattern,
  kindSchema,
} from "@/lib/validation/equipment";
import * as equipment from "@/server/equipment";
import * as steps from "@/server/equipment-steps";
import type {
  ItemFormState,
  StepResult,
  UploadTarget,
} from "@/server/equipment-steps";

// The organisation's catalog. Server Actions are public endpoints: each
// step checks its input, and the backend checks the caller's role again.
// The global catalog changes only in the admin console.

const w = messages.equipment;
const denied = w.upload.denied;

/** Signs a PUT of the file to storage, for the browser to send it. */
export async function startUpload(
  request: unknown,
): Promise<StepResult<UploadTarget>> {
  return steps.startUpload("tenant", denied, request);
}

/** Imports an uploaded file as a new item, then opens it. */
export async function importFile(request: unknown): Promise<StepResult> {
  const result = await steps.importFile("tenant", denied, request);
  if (!result.ok) return result;
  redirect(itemPath(result.value.kind, result.value.id));
}

/** Adds an uploaded file as the item's next revision. */
export async function reviseItem(request: unknown): Promise<StepResult> {
  const result = await steps.reviseItem("tenant", denied, request);
  if (!result.ok) return result;
  revalidatePath(itemPath(result.value.kind, result.value.id));
  return { ok: true, value: undefined };
}

/** Archives an item from the version the page showed. */
export async function archiveItem(
  _previous: ItemFormState,
  form: FormData,
): Promise<ItemFormState> {
  const result = await steps.archiveItem("tenant", denied, form);
  if (!result.ok) return { message: result.message };
  redirect(itemPath(result.value.kind, result.value.id));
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
    return { message: w.upload.stale };
  const outcome = await equipment.copyItem(kind.data, source, key.data);
  if (!outcome.ok)
    return { message: outcomeMessage(kind.data, outcome, w, denied) };
  redirect(itemPath(kind.data, outcome.item.id));
}
