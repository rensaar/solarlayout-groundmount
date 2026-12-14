import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AppShellBody } from "@rensaar/ui";
import { PageHeader } from "@/components/page-header";
import { ProjectForm } from "@/components/projects/project-form";
import { ProjectFormSkeleton } from "@/components/projects/project-skeletons";
import { messages } from "@/lib/messages";
import { getProject, getProjectRights } from "@/server/projects";

const m = messages.projects.edit;

export const metadata: Metadata = { title: m.title };

const PROJECT_ID = /^prj_[0-9a-z]{26}$/;

// The project's name is its h1, so the header streams in with it.
export default function ProjectPage({
  params,
}: PageProps<"/projects/[projectId]">) {
  return (
    <Suspense fallback={<ProjectFrame title={m.title} />}>
      <ProjectEditor params={params} />
    </Suspense>
  );
}

async function ProjectEditor({
  params,
}: {
  params: PageProps<"/projects/[projectId]">["params"];
}) {
  const { projectId } = await params;
  if (!PROJECT_ID.test(projectId)) notFound();
  const [project, rights] = await Promise.all([
    getProject(projectId),
    getProjectRights(),
  ]);
  if (!project) notFound();
  return (
    <>
      <PageHeader title={project.name} />
      <AppShellBody className="grid content-start gap-4">
        <ProjectForm
          mode={{ kind: "edit", project, canChange: rights.update }}
        />
      </AppShellBody>
    </>
  );
}

function ProjectFrame({ title }: { title: string }) {
  return (
    <>
      <PageHeader title={title} />
      <AppShellBody className="grid content-start gap-4">
        <ProjectFormSkeleton />
      </AppShellBody>
    </>
  );
}
