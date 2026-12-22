import Link from "next/link";
import {
  Button,
  Card,
  EmptyState,
  Icon,
  RecordLink,
  RecordList,
  RecordListItem,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  TableWrap,
} from "@rensaar/ui";
import { Archive, Plus } from "lucide-react";
import { SiteBoundaryArt } from "@solarlayout/ui/site/site-boundary-art";
import {
  fill,
  formatDate,
  formatMegawatts,
  type ProjectRights,
} from "@/application/projects/view";
import { CursorPager } from "@/components/cursor-pager";
import type { Project, ProjectPage, ProjectState } from "@/domain/project";
import { messages } from "@/lib/messages";
import { projectPath, projectsPath } from "@/lib/routes";
import { ProjectMenu } from "./project-menu";

const m = messages.projects;

const capacityOf = (p: Project, notSet: string) =>
  p.contract?.capacityAc
    ? formatMegawatts(p.contract.capacityAc, m.megawatts)
    : notSet;

// The archived list shows when a project was archived, the other one when it
// last changed.
const LISTS = {
  active: {
    column: m.updated,
    on: m.updatedOn,
    dateOf: (p: Project) => p.updatedAt,
    empty: { title: m.states.noActive, text: m.states.noActiveText },
  },
  archived: {
    column: m.archived,
    on: m.archivedOn,
    dateOf: (p: Project) => p.archivedAt ?? p.updatedAt,
    empty: { title: m.states.noArchived, text: m.states.noArchivedText },
  },
};

/** An organisation's first visit: it has no project, active or archived. */
export function NoProjects() {
  return (
    <Card>
      <EmptyState
        art={<SiteBoundaryArt />}
        title={m.emptyTitle}
        description={m.emptyText}
        action={<NewProjectButton />}
        titleLevel={2}
      />
    </Card>
  );
}

/**
 * The caller's active or archived projects, newest first: a record list on phones and a table
 * from tablet up, as the design system's Record list card asks, with a link
 * to the next page while there is one. Each record and each row has the same
 * menu.
 */
export function ProjectList({
  state,
  page,
  paged,
  can,
}: {
  state: ProjectState;
  page: ProjectPage;
  /** Whether this is a later page, so the first is a link away. */
  paged: boolean;
  can: ProjectRights;
}) {
  const { column, on, dateOf, empty } = LISTS[state];
  if (page.items.length === 0 && !paged)
    return (
      <Card>
        <EmptyState
          icon={Archive}
          title={empty.title}
          description={empty.text}
          titleLevel={2}
        />
      </Card>
    );
  const pager =
    paged || page.nextCursor ? (
      <CursorPager
        words={m}
        first={paged ? projectsPath(state) : undefined}
        next={
          page.nextCursor
            ? {
                pathname: "/projects",
                query: { state, cursor: page.nextCursor },
              }
            : undefined
        }
      />
    ) : undefined;
  return (
    <>
      <div className="grid gap-4 tablet:hidden">
        <RecordList aria-label={m.list}>
          {page.items.map((p) => (
            <RecordListItem
              key={p.id}
              title={
                <RecordLink asChild>
                  <Link href={projectPath(p.id)}>{p.name}</Link>
                </RecordLink>
              }
              meta={[
                capacityOf(p, m.capacityNotSet),
                fill(on, { date: formatDate(dateOf(p)) }),
              ]}
              actions={<ProjectMenu project={p} can={can} />}
            />
          ))}
        </RecordList>
        {pager}
      </div>
      <TableWrap label={m.list} footer={pager} className="hidden tablet:flex">
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell>{m.name}</TableHeaderCell>
              <TableHeaderCell numeric>{m.capacity}</TableHeaderCell>
              <TableHeaderCell numeric>{column}</TableHeaderCell>
              <TableHeaderCell>
                <span className="sr-only">{m.actions}</span>
              </TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {page.items.map((p) => (
              <TableRow key={p.id}>
                <TableCell main>
                  <Link href={projectPath(p.id)}>{p.name}</Link>
                </TableCell>
                <TableCell
                  numeric
                  className={p.contract?.capacityAc ? undefined : "text-muted"}
                >
                  {capacityOf(p, m.notSet)}
                </TableCell>
                <TableCell numeric>{formatDate(dateOf(p))}</TableCell>
                <TableCell actions>
                  <ProjectMenu project={p} can={can} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableWrap>
    </>
  );
}

export function NewProjectButton() {
  return (
    <Button asChild variant="primary">
      <Link href="/projects/new">
        <Icon icon={Plus} />
        {m.new}
      </Link>
    </Button>
  );
}
