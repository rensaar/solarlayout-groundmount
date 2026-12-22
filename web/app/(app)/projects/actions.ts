"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { fill, powerOf } from "@/application/projects/view";
import type { FieldProblem } from "@/application/projects/ports";
import type { Project, ProjectInput } from "@/domain/project";
import { messages } from "@/lib/messages";
import { projectPath } from "@/lib/routes";
import {
  firstErrors,
  newProjectSchema,
  projectChangeSchema,
  projectFormSchema,
  type ProjectFormField,
} from "@/lib/validation/project";
import * as projects from "@/server/projects";

// Server Actions are public endpoints: each checks the shape of its input
// with Zod, then hands it to the backend, which applies the rules and checks
// the caller's permission again.

const m = messages.projects.form;

const FIELDS = projectFormSchema.keyof().options;

/** Why a project was not created or changed: by field, or for all of it. */
export type ProjectFormErrors = Partial<
  Record<ProjectFormField | "form", string>
>;

export interface NotSaved {
  ok: false;
  errors: ProjectFormErrors;
  /** Someone changed the project first, so only a reload helps. */
  stale?: true;
}

type Read =
  { ok: true; input: ProjectInput } | { ok: false; errors: ProjectFormErrors };

function read(fields: unknown): Read {
  const parsed = projectFormSchema.safeParse(fields);
  if (!parsed.success)
    return { ok: false, errors: firstErrors<ProjectFormField>(parsed.error) };
  const { contractedCapacityAc, ...details } = parsed.data;
  return {
    ok: true,
    input: { ...details, contractedCapacityAc: powerOf(contractedCapacityAc) },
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

/** Creates a project, then opens its page; only a refusal comes back. */
export async function createProject(request: unknown): Promise<NotSaved> {
  const { fields, idempotencyKey } = newProjectSchema.parse(request);
  const form = read(fields);
  if (!form.ok) return form;
  const outcome = await projects.createProject(form.input, idempotencyKey);
  if (outcome.ok) redirect(projectPath(outcome.project.id));
  return {
    ok: false,
    errors:
      outcome.reason === "invalid"
        ? problemsByField(outcome.problems)
        : { form: m.denied },
  };
}

/** Replaces a project's fields: a field left empty is cleared. */
export async function updateProject(
  request: unknown,
): Promise<{ ok: true; project: Project } | NotSaved> {
  const { id, version, fields } = projectChangeSchema.parse(request);
  const form = read(fields);
  if (!form.ok) return form;
  const outcome = await projects.updateProject(id, version, form.input);
  if (outcome.ok) {
    // The page's heading and its date of the last save.
    revalidatePath(projectPath(id));
    return { ok: true, project: outcome.project };
  }
  if (outcome.reason === "stale")
    return { ok: false, errors: { form: m.stale }, stale: true };
  return {
    ok: false,
    errors:
      outcome.reason === "invalid"
        ? problemsByField(outcome.problems)
        : { form: m.denied },
  };
}
