import { z } from "zod";
import { figureOf } from "@/application/projects/sections";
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

export const projectFormSchema = z.object({
  name: z.string({ error: e.required }),
  description: optionalText,
  notes: optionalText,
  contractedCapacityAc: z.preprocess(
    (text) => (typeof text === "string" ? (figureOf(text) ?? undefined) : text),
    z.number({ error: e.invalid }).finite({ error: e.invalid }).optional(),
  ),
});

export type ProjectFormField = keyof z.infer<typeof projectFormSchema>;

/** 1 to 255 visible ASCII characters, as the contract asks. */
export const idempotencyKeySchema = z.string().regex(/^[\x21-\x7E]{1,255}$/);

export const projectIdSchema = z.string().regex(/^prj_[0-9a-z]{26}$/);

const versionSchema = z.number().int().min(0);

/** A new project: its fields, and the key that makes a retry create nothing more. */
export const newProjectSchema = z.object({
  fields: z.unknown(),
  idempotencyKey: idempotencyKeySchema,
});

/** A change to a project, made from the version the page read. */
export const projectChangeSchema = z.object({
  id: projectIdSchema,
  version: versionSchema,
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
