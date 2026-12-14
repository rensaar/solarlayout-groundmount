"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { messages } from "@/lib/messages";
import { catalogRoutes } from "@/lib/routes";
import * as steps from "@/server/equipment-steps";
import type {
  ItemFormState,
  StepResult,
  UploadTarget,
} from "@/server/equipment-steps";

// The global catalog, from the staff admin console. Server Actions are
// public endpoints: each step checks its input, and the admin API checks
// the staff claim again on every request (ADR 013).

const routes = catalogRoutes.admin;
const denied = messages.admin.denied;

/** Signs a PUT of the file to storage, for the browser to send it. */
export async function startUpload(
  request: unknown,
): Promise<StepResult<UploadTarget>> {
  return steps.startUpload("global", denied, request);
}

/** Imports an uploaded file as a new global item, then opens it. */
export async function importFile(request: unknown): Promise<StepResult> {
  const result = await steps.importFile("global", denied, request);
  if (!result.ok) return result;
  redirect(routes.item(result.value.kind, result.value.id));
}

/** Adds an uploaded file as the global item's next revision. */
export async function reviseItem(request: unknown): Promise<StepResult> {
  const result = await steps.reviseItem("global", denied, request);
  if (!result.ok) return result;
  revalidatePath(routes.item(result.value.kind, result.value.id));
  return { ok: true, value: undefined };
}

/** Archives a global item from the version the page showed. */
export async function archiveItem(
  _previous: ItemFormState,
  form: FormData,
): Promise<ItemFormState> {
  const result = await steps.archiveItem("global", denied, form);
  if (!result.ok) return { message: result.message };
  redirect(routes.item(result.value.kind, result.value.id));
}
