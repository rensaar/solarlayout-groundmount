import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Badge } from "@rensaar/ui";
import { fill, formatDate, projectRights } from "@/application/projects/view";
import { mayChangeSite } from "@/application/site/view";
import { Page, type Crumb } from "@/components/page";
import { ArchivedProject } from "@/components/projects/archived-project";
import {
  ArchivedAlert,
  MoveSection,
} from "@/components/projects/project-moves";
import { ProjectSections } from "@/components/projects/project-sections";
import { Refusals } from "@/components/projects/refusal";
import { SiteSection } from "@/components/site/site-section";
import { SectionsSkeleton } from "@/components/skeletons";
import type { ProjectState } from "@/domain/project";
import { messages } from "@/lib/messages";
import { projectsPath } from "@/lib/routes";
import { getProject } from "@/server/projects";
import { getMe } from "@/server/tenancy";

const m = messages.projects.edit;

export const metadata: Metadata = { title: m.title };

/** Back to the list that the project is in. */
const trailTo = (state: ProjectState): Crumb[] => [
  { label: messages.projects.title, href: projectsPath(state) },
];

const PROJECT_ID = /^prj_[0-9a-z]{26}$/;

// The project's name is its h1, so the header streams in with it.
export default function ProjectPage({
  params,
  searchParams,
}: PageProps<"/projects/[projectId]">) {
  return (
    <Suspense fallback={<ProjectFrame />}>
      <ProjectEditor params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ProjectEditor({
  params,
  searchParams,
}: PageProps<"/projects/[projectId]">) {
  const { projectId } = await params;
  // "Edit project" in the list opens the page with ?edit (lib/routes.ts).
  const { edit, confirmed } = await searchParams;
  const startInName = edit !== undefined;
  if (!PROJECT_ID.test(projectId)) notFound();
  const [project, me] = await Promise.all([getProject(projectId), getMe()]);
  if (!project) notFound();
  const can = projectRights(me.permissions);
  const site = {
    projectId,
    projectName: project.name,
    mayChange: mayChangeSite(me.permissions),
    // An import that the person confirmed opens the page with ?confirmed.
    confirmed: confirmed === undefined ? undefined : Number(confirmed),
  };
  const { archivedAt } = project;
  const archived = project.state === "archived";
  return (
    <Page
      title={project.name}
      description={fill(m.lastSaved, { date: formatDate(project.updatedAt) })}
      badge={archived ? <Badge>{messages.projects.archived}</Badge> : undefined}
      trail={trailTo(project.state)}
      backOnPhone
    >
      {/* In the same place in both states, so that its message stays when the
          project turns out to be archived. */}
      <Refusals>
        {archivedAt ? (
          <ArchivedAlert
            project={project}
            archivedAt={archivedAt}
            canRestore={can.restore}
          />
        ) : null}
        <div>
          {/* The site streams in on its own, as the other sections need none of
            it. Not when the page opens in the name: a site that arrived above
            it later would push the name out of sight. */}
          {startInName && !archived ? (
            <SiteSection {...site} archived={false} />
          ) : (
            <Suspense fallback={<SectionsSkeleton fields={[2]} />}>
              <SiteSection {...site} archived={archived} />
            </Suspense>
          )}
          {archived ? (
            <ArchivedProject project={project} />
          ) : (
            <ProjectSections project={project} startInName={startInName} />
          )}
          {archived && can.delete ? (
            <MoveSection key="delete" move="delete" project={project} />
          ) : null}
          {!archived && can.archive ? (
            <MoveSection key="archive" move="archive" project={project} />
          ) : null}
        </div>
      </Refusals>
    </Page>
  );
}

function ProjectFrame() {
  return (
    <Page title={m.title} trail={trailTo("active")} backOnPhone>
      <SectionsSkeleton fields={[2, 3, 1]} />
    </Page>
  );
}
