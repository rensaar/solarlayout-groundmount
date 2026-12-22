import type { Metadata } from "next";
import { Suspense } from "react";
import { Text } from "@rensaar/ui";
import { projectRights } from "@/application/projects/view";
import { Page } from "@/components/page";
import {
  NewProjectButton,
  NoProjects,
  ProjectList,
} from "@/components/projects/project-list";
import { ProjectTabs } from "@/components/projects/project-tabs";
import { Refusals } from "@/components/projects/refusal";
import { ListSkeleton } from "@/components/skeletons";
import { messages } from "@/lib/messages";
import { getProjectPage, hasArchivedProject } from "@/server/projects";
import { getMe } from "@/server/tenancy";

const m = messages.projects;

export const metadata: Metadata = { title: m.title };

// A cursor this app's own links carry; anything else starts at the top.
const CURSOR = /^[A-Za-z0-9_-]{22}$/;

// The frame prerenders; the page of projects streams in at request time, read
// with the caller's session token. Admins and members both create projects
// (ADR 034), so the page shows "New project" to everyone. The header's action
// waits for the page: with no project at all, the empty state offers it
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
  const query = await searchParams;
  const state = query.state === "archived" ? "archived" : "active";
  const after =
    typeof query.cursor === "string" && CURSOR.test(query.cursor)
      ? query.cursor
      : undefined;
  const [page, me] = await Promise.all([getProjectPage(state, after), getMe()]);
  const none =
    state === "active" &&
    page.items.length === 0 &&
    after === undefined &&
    !(await hasArchivedProject());
  if (none)
    return (
      <Page title={m.title} description={m.description}>
        <NoProjects />
      </Page>
    );
  return (
    <Page
      title={m.title}
      description={m.description}
      actions={<NewProjectButton />}
    >
      <Refusals>
        <ProjectTabs state={state}>
          {state === "archived" && page.items.length > 0 ? (
            <Text tone="muted">{m.states.archivedText}</Text>
          ) : null}
          <ProjectList
            state={state}
            page={page}
            paged={after !== undefined}
            can={projectRights(me.permissions)}
          />
        </ProjectTabs>
      </Refusals>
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
