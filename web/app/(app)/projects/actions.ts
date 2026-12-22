"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { z } from "zod";
import { fill } from "@/application/projects/view";
import type {
  ChangeOutcome,
  FieldProblem,
  Refusal,
} from "@/application/projects/ports";
import type { Project, ProjectField } from "@/domain/project";
import { messages } from "@/lib/messages";
import { projectPath, sitePath } from "@/lib/routes";
import {
  firstErrors,
  newProjectSchema,
  projectChangeSchema,
  projectRefSchema,
  sectionSchemas,
} from "@/lib/validation/project";
import * as projects from "@/server/projects";

// Server Actions are public endpoints: each checks the shape of its input
// with Zod, then hands it to the backend, which applies the rules and checks
// the caller's permission again.

const m = messages.projects.form;

/** Why a project was not created or changed: by field, or for all of it. */
export type ProjectFormErrors = Partial<Record<ProjectField | "form", string>>;

/** A form that was not saved, for a reason in the form itself. */
export interface NotSaved {
  ok: false;
  errors: ProjectFormErrors;
  /** Someone changed the project first, so only a reload helps. */
  stale?: true;
}

/** What the project is now refuses the change. The page is read again. */
export interface Refused {
  ok: false;
  refusal: { title: string; text: string };
}

const FIELDS = [
  ...sectionSchemas.details.keyof().options,
  ...sectionSchemas.contract.keyof().options,
];

const fieldOf = (path: string) =>
  FIELDS.find((field) => path === field || path === `contract.${field}`);

/** The backend's broken rules, in the catalog's words, by field. */
function problemsByField(problems: FieldProblem[]): ProjectFormErrors {
  const errors: ProjectFormErrors = {};
  for (const p of problems)
    errors[fieldOf(p.field) ?? "form"] ??= fill(m.errors[p.code], {
      limit: p.limit ?? 0,
    });
  return errors;
}

/** Creates a project, then opens its page; only a refusal comes back. */
export async function createProject(request: unknown): Promise<NotSaved> {
  const { fields, idempotencyKey } = newProjectSchema.parse(request);
  const details = sectionSchemas.details.safeParse(fields);
  const contract = sectionSchemas.contract.safeParse(fields);
  if (!details.success || !contract.success)
    return {
      ok: false,
      errors: {
        ...(details.error && firstErrors<ProjectField>(details.error)),
        ...(contract.error && firstErrors<ProjectField>(contract.error)),
      },
    };
  const outcome = await projects.createProject(
    { ...details.data, contract: contract.data },
    idempotencyKey,
  );
  if (outcome.ok) redirect(projectPath(outcome.project.id));
  return {
    ok: false,
    errors:
      outcome.reason === "invalid"
        ? problemsByField(outcome.problems)
        : { form: m.denied },
  };
}

/** Every page that shows the project, or lists it, is read again. */
function changed(id: string) {
  revalidatePath("/projects");
  revalidatePath(projectPath(id));
  revalidatePath(sitePath(id));
}

function refused(id: string, reason: Refusal): Refused {
  changed(id);
  return { ok: false, refusal: messages.projects.refusals[reason] };
}

type Saved = { ok: true; project: Project } | NotSaved | Refused;

/** Saves 1 section of a project: a field left empty is cleared. */
async function saveSection<S extends z.ZodObject>(
  request: unknown,
  section: S,
  save: (
    project: { id: string; version: number },
    fields: z.infer<S>,
  ) => Promise<ChangeOutcome>,
): Promise<Saved> {
  const { project, fields } = projectChangeSchema.parse(request);
  const form = section.safeParse(fields);
  if (!form.success)
    return { ok: false, errors: firstErrors<ProjectField>(form.error) };
  const outcome = await save(project, form.data);
  if (outcome.ok) {
    changed(project.id);
    return outcome;
  }
  switch (outcome.reason) {
    case "invalid":
      return { ok: false, errors: problemsByField(outcome.problems) };
    case "stale":
      return { ok: false, errors: { form: m.stale }, stale: true };
    case "denied":
      return { ok: false, errors: { form: m.denied } };
    default:
      return refused(project.id, outcome.reason);
  }
}

export async function updateDetails(request: unknown): Promise<Saved> {
  return saveSection(request, sectionSchemas.details, projects.updateDetails);
}

export async function updateContract(request: unknown): Promise<Saved> {
  return saveSection(request, sectionSchemas.contract, projects.updateContract);
}

/** Archives, restores or deletes a project, or says why its state did not change. */
async function move(
  request: unknown,
  to: (project: {
    id: string;
    version: number;
  }) => Promise<ChangeOutcome<object>>,
): Promise<{ ok: true } | Refused> {
  const project = projectRefSchema.parse(request);
  const outcome = await to(project);
  if (outcome.ok) {
    changed(project.id);
    return { ok: true };
  }
  if (outcome.reason === "invalid")
    throw new Error(`Unexpected answer to a change of ${project.id}`);
  return refused(project.id, outcome.reason);
}

export async function archiveProject(request: unknown) {
  return move(request, projects.archiveProject);
}

export async function restoreProject(request: unknown) {
  return move(request, projects.restoreProject);
}

export async function deleteProject(request: unknown) {
  return move(request, projects.deleteProject);
}
