import type { Metadata } from "next";
import { Suspense } from "react";
import { AppShellBody } from "@rensaar/ui";
import { PageHeader } from "@/components/page-header";
import {
  NewProjectButton,
  ProjectList,
} from "@/components/projects/project-list";
import { ProjectListSkeleton } from "@/components/projects/project-skeletons";
import { messages } from "@/lib/messages";
import { getProjectPage, getProjectRights } from "@/server/projects";

const m = messages.projects;

export const metadata: Metadata = { title: m.title };

// A cursor this app's own links carry; anything else starts at the top.
const CURSOR = /^[A-Za-z0-9_-]{22}$/;

// The frame prerenders; the page of projects and the caller's rights stream
// in at request time, read with their session token. The header's action
// waits for them: with no projects yet, the empty state offers "New project"
// instead, so the action shows once (docs/how-to/add-a-string.md).
export default function ProjectsPage({ searchParams }: PageProps<"/projects">) {
  return (
    <Suspense fallback={<ProjectsFrame />}>
      <Projects searchParams={searchParams} />
    </Suspense>
  );
}

async function Projects({
  searchParams,
}: {
  searchParams: PageProps<"/projects">["searchParams"];
}) {
  const { cursor } = await searchParams;
  const after =
    typeof cursor === "string" && CURSOR.test(cursor) ? cursor : undefined;
  const [page, rights] = await Promise.all([
    getProjectPage(after),
    getProjectRights(),
  ]);
  const empty = page.items.length === 0 && after === undefined;
  return (
    <>
      <PageHeader
        title={m.title}
        action={rights.create && !empty ? <NewProjectButton /> : undefined}
      />
      <AppShellBody className="grid content-start gap-4">
        <ProjectList
          page={page}
          paged={after !== undefined}
          canCreate={rights.create}
        />
      </AppShellBody>
    </>
  );
}

/** The page while its projects load: the same frame, so nothing jumps. */
function ProjectsFrame() {
  return (
    <>
      <PageHeader title={m.title} />
      <AppShellBody className="grid content-start gap-4">
        <ProjectListSkeleton />
      </AppShellBody>
    </>
  );
}
