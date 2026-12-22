import type { Metadata } from "next";
import { Suspense } from "react";
import { Page } from "@/components/page";
import {
  NewProjectButton,
  ProjectList,
} from "@/components/projects/project-list";
import { ListSkeleton } from "@/components/skeletons";
import { messages } from "@/lib/messages";
import { getProjectPage } from "@/server/projects";

const m = messages.projects;

export const metadata: Metadata = { title: m.title };

// A cursor this app's own links carry; anything else starts at the top.
const CURSOR = /^[A-Za-z0-9_-]{22}$/;

// The frame prerenders; the page of projects streams in at request time, read
// with the caller's session token. Admins and members both create projects
// (ADR 034), so the page shows "New project" to everyone. The header's action
// waits for the page: with no projects yet, the empty state offers it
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
  const page = await getProjectPage(after);
  const empty = page.items.length === 0 && after === undefined;
  return (
    <Page
      title={m.title}
      description={m.description}
      actions={empty ? undefined : <NewProjectButton />}
    >
      <ProjectList page={page} paged={after !== undefined} />
    </Page>
  );
}

/** The page while its projects load: the same frame, so nothing jumps. */
function ProjectsFrame() {
  return (
    <Page title={m.title} description={m.description}>
      <ListSkeleton />
    </Page>
  );
}
