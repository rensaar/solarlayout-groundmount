"use server";

import { redirect } from "next/navigation";
import { fill, powerOf } from "@/application/projects/view";
import type { FieldProblem } from "@/application/projects/ports";
import type { ProjectInput } from "@/domain/project";
import { messages } from "@/lib/messages";
import { projectPath } from "@/lib/routes";
import {
  firstErrors,
  idempotencyKeySchema,
  projectFormSchema,
  projectIdSchema,
  versionSchema,
  type ProjectFormField,
} from "@/lib/validation/project";
import * as projects from "@/server/projects";

// Server Actions are public endpoints: each checks the shape of its input
// with Zod, then hands it to the backend, which applies the rules and checks
// the caller's permission again.

const m = messages.projects.form;

const FIELDS = projectFormSchema.keyof().options;

export type ProjectFormErrors = Partial<
  Record<ProjectFormField | "form", string>
>;

export interface ProjectFormState {
  errors: ProjectFormErrors;
  /** What was sent, so the form shows it again after React resets it. */
  fields: Record<string, string>;
  /** The version the form edits now: it rises with each saved change. */
  version?: number;
  /** When the last change was saved, so the form can say so. */
  savedAt?: number;
}

function read(form: FormData) {
  const text = (key: string) => {
    const value = form.get(key);
    return typeof value === "string" ? value : undefined;
  };
  const fields: Record<string, string> = {};
  for (const key of FIELDS) fields[key] = text(key) ?? "";
  const parsed = projectFormSchema.safeParse({
    name: text("name"),
    description: text("description"),
    notes: text("notes"),
    contractedCapacityAc: text("contractedCapacityAc"),
  });
  const input: ProjectInput | undefined = parsed.success
    ? {
        ...parsed.data,
        contractedCapacityAc: powerOf(parsed.data.contractedCapacityAc),
      }
    : undefined;
  return {
    text,
    fields,
    input,
    errors: parsed.success ? {} : firstErrors<ProjectFormField>(parsed.error),
  };
}

const isField = (name: string): name is ProjectFormField =>
  (FIELDS as readonly string[]).includes(name);

/** The backend's broken rules, in the catalog's words, by field. */
function problemsByField(problems: FieldProblem[]): ProjectFormErrors {
  const errors: ProjectFormErrors = {};
  for (const p of problems) {
    const field = isField(p.field) ? p.field : "form";
    errors[field] ??= fill(m.errors[p.code], { limit: p.limit ?? 0 });
  }
  return errors;
}

export async function createProject(
  _previous: ProjectFormState,
  form: FormData,
): Promise<ProjectFormState> {
  const { text, fields, input, errors } = read(form);
  const key = idempotencyKeySchema.safeParse(text("idempotencyKey"));
  if (!input || !key.success) return { errors, fields };

  const outcome = await projects.createProject(input, key.data);
  if (outcome.ok) redirect(projectPath(outcome.project.id));
  if (outcome.reason === "invalid")
    return { errors: problemsByField(outcome.problems), fields };
  return { errors: { form: m.denied }, fields };
}

export async function updateProject(
  previous: ProjectFormState,
  form: FormData,
): Promise<ProjectFormState> {
  const { text, fields, input, errors } = read(form);
  const id = projectIdSchema.safeParse(text("id"));
  const version = versionSchema.safeParse(text("version"));
  if (!id.success || !version.success)
    return { errors: { form: m.stale }, fields, version: previous.version };
  if (!input) return { errors, fields, version: version.data };

  const outcome = await projects.updateProject(id.data, version.data, input);
  if (outcome.ok)
    return {
      errors: {},
      fields,
      version: outcome.project.version,
      savedAt: Date.now(),
    };
  return {
    errors:
      outcome.reason === "invalid"
        ? problemsByField(outcome.problems)
        : { form: outcome.reason === "stale" ? m.stale : m.denied },
    fields,
    version: version.data,
  };
}
