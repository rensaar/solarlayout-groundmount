import type { Project, ProjectField } from "@/domain/project";
import { megawatts } from "./view";

// A project's page edits it in sections, each with its own save. The API
// replaces the whole project, and clears what is left out, so a save of 1
// section also sends the other's last saved values.

/** A project's fields as a person types them; a capacity is in megawatts. */
export type ProjectText = Record<ProjectField, string>;

export type Section = "details" | "contract";

const FIELDS: Record<Section, readonly ProjectField[]> = {
  details: ["name", "description", "notes"],
  contract: ["contractedCapacityAc"],
};

export const NO_TEXT: ProjectText = {
  name: "",
  description: "",
  notes: "",
  contractedCapacityAc: "",
};

export function textOf(project: Project): ProjectText {
  const capacity = megawatts(project.contractedCapacityAc);
  return {
    name: project.name,
    description: project.description ?? "",
    notes: project.notes ?? "",
    contractedCapacityAc: capacity === undefined ? "" : String(capacity),
  };
}

/** "1,234.5" → 1234.5; empty → null; anything else → NaN. */
export function figureOf(text: string): number | null {
  const plain = text.replace(/[,\s]/g, "");
  return plain === "" ? null : Number(plain);
}

/** Whether a section holds a change that is not saved. */
export function isChanged(
  section: Section,
  typed: ProjectText,
  saved: ProjectText,
): boolean {
  return FIELDS[section].some((field) =>
    field === "contractedCapacityAc"
      ? !Object.is(figureOf(typed[field]), figureOf(saved[field]))
      : typed[field] !== saved[field],
  );
}

/** The text in `base`, with 1 section's fields taken from `other`. */
export function withSection(
  section: Section,
  base: ProjectText,
  other: ProjectText,
): ProjectText {
  const fields = Object.fromEntries(
    FIELDS[section].map((field) => [field, other[field]]),
  );
  return { ...base, ...fields };
}
