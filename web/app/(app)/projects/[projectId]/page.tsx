import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Page, type Crumb } from "@/components/page";
import { ProjectForm } from "@/components/projects/project-form";
import { SiteSection } from "@/components/site/site-section";
import { DetailsSkeleton, FormSkeleton } from "@/components/skeletons";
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
  const { edit } = await searchParams;
  if (!PROJECT_ID.test(projectId)) notFound();
  const project = await getProject(projectId);
  if (!project) notFound();
  return (
    <Page title={project.name} trail={trail}>
      {/* The site streams in on its own: the form needs none of it. */}
      <Suspense fallback={<DetailsSkeleton count={4} />}>
        <SiteSection projectId={projectId} />
      </Suspense>
      <ProjectForm
        mode={{ kind: "edit", project, startInName: edit !== undefined }}
      />
    </Page>
  );
}

function ProjectFrame() {
  return (
    <Page title={m.title} trail={trail}>
      <FormSkeleton />
    </Page>
  );
}
