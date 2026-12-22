import { z } from "zod";
import { figureOf } from "@/application/projects/sections";
import { powerOf } from "@/application/projects/view";
import { messages } from "@/lib/messages";

// The shape of what the project form sends. Server Actions check it, as
// input from a browser is untrusted. The rules a project follows (lengths,
// what capacity may be) are the backend's: it answers with field errors.

const e = messages.projects.form.errors;

/** Empty text is absent, as the backend stores it. */
const optionalText = z
  .string()
  .transform((v) => (v.trim() === "" ? undefined : v))
  .optional();

const detailsSchema = z.object({
  name: z.string({ error: e.required }),
  description: optionalText,
  notes: optionalText,
});

const contractSchema = z.object({
  kind: z.preprocess(
    (text) => (text === "" ? undefined : text),
    z.enum(["tender", "ppa", "captive"]).optional(),
  ),
  /** In watts, as the API takes it; a person types megawatts. */
  capacityAc: z.preprocess(
    (text) => (typeof text === "string" ? (figureOf(text) ?? undefined) : text),
    z
      .number({ error: e.invalid })
      .finite({ error: e.invalid })
      .optional()
      .transform(powerOf),
  ),
});

/** The fields of each section of a project's form, which saves on its own. */
export const sectionSchemas = {
  details: detailsSchema,
  contract: contractSchema,
};

/** 1 to 255 visible ASCII characters, as the contract asks. */
export const idempotencyKeySchema = z.string().regex(/^[\x21-\x7E]{1,255}$/);

export const projectIdSchema = z.string().regex(/^prj_[0-9a-z]{26}$/);

const versionSchema = z.number().int().min(0);

/** A new project: its fields, and the key that makes a retry create nothing more. */
export const newProjectSchema = z.object({
  fields: z.unknown(),
  idempotencyKey: idempotencyKeySchema,
});

/** A project, at the version the page read. */
export const projectRefSchema = z.object({
  id: projectIdSchema,
  version: versionSchema,
});

/** A change to 1 section of a project. */
export const projectChangeSchema = z.object({
  project: projectRefSchema,
  fields: z.unknown(),
});

/** The first message per field, for showing next to that field. */
export function firstErrors<K extends string>(
  error: z.ZodError,
): Partial<Record<K, string>> {
  const out: Partial<Record<K, string>> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "") as K;
    if (key && !out[key]) out[key] = issue.message;
  }
  return out;
}
