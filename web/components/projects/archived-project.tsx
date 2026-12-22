import {
  DescriptionDetails,
  DescriptionItem,
  DescriptionList,
  DescriptionTerm,
  FormSection,
} from "@rensaar/ui";
import type { Section } from "@/application/projects/sections";
import { formatMegawatts } from "@/application/projects/view";
import type { Project } from "@/domain/project";
import { messages } from "@/lib/messages";

const m = messages.projects;
const f = m.form;

/** An archived project's basic information and contract, to read. */
export function ArchivedProject({ project }: { project: Project }) {
  const { kind, capacityAc } = project.contract ?? {};
  return (
    <>
      <ReadSection
        id="details"
        rows={[
          [f.name, project.name],
          [f.description, project.description],
          [f.notes, project.notes],
        ]}
      />
      <ReadSection
        id="contract"
        rows={[
          [f.kind, kind && f.kinds[kind].name],
          [f.capacity, capacityAc && formatMegawatts(capacityAc, m.megawatts)],
        ]}
      />
    </>
  );
}

function ReadSection({
  id,
  rows,
}: {
  id: Section;
  rows: readonly (readonly [label: string, value: string | undefined])[];
}) {
  return (
    <FormSection
      card
      aria-labelledby={`${id}-title`}
      title={<span id={`${id}-title`}>{f[id].title}</span>}
      description={f[id].body}
    >
      <DescriptionList>
        {rows.map(([label, value]) => (
          <DescriptionItem key={label}>
            <DescriptionTerm>{label}</DescriptionTerm>
            <DescriptionDetails className="wrap-anywhere whitespace-pre-line">
              {value ?? m.notSet}
            </DescriptionDetails>
          </DescriptionItem>
        ))}
      </DescriptionList>
    </FormSection>
  );
}
