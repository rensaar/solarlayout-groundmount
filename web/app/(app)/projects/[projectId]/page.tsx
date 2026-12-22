import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { fill, formatDate } from "@/application/projects/view";
import { Page, type Crumb } from "@/components/page";
import { ProjectSections } from "@/components/projects/project-sections";
import { SiteSection } from "@/components/site/site-section";
import { SectionsSkeleton } from "@/components/skeletons";
import { messages } from "@/lib/messages";
import { getProject } from "@/server/projects";

const m = messages.projects.edit;

export const metadata: Metadata = { title: m.title };

const trail: Crumb[] = [{ label: messages.projects.title, href: "/projects" }];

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
  const startInName = (await searchParams).edit !== undefined;
  if (!PROJECT_ID.test(projectId)) notFound();
  const project = await getProject(projectId);
  if (!project) notFound();
  return (
    <Page
      title={project.name}
      description={fill(m.lastSaved, { date: formatDate(project.updatedAt) })}
      trail={trail}
      backOnPhone
    >
      <div>
        {/* The site streams in on its own, as the other sections need none of
            it. Not when the page opens in the name: a site that arrived above
            it later would push the name out of sight. */}
        {startInName ? (
          <SiteSection projectId={projectId} />
        ) : (
          <Suspense fallback={<SectionsSkeleton fields={[2]} />}>
            <SiteSection projectId={projectId} />
          </Suspense>
        )}
        <ProjectSections project={project} startInName={startInName} />
      </div>
    </Page>
  );
}

function ProjectFrame() {
  return (
    <Page title={m.title} trail={trail} backOnPhone>
      <SectionsSkeleton fields={[2, 3, 1]} />
    </Page>
  );
}
