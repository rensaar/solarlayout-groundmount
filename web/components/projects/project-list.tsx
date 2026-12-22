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
import { Plus } from "lucide-react";
import { SiteBoundaryArt } from "@solarlayout/ui/site/site-boundary-art";
import { fill, formatDate, formatMegawatts } from "@/application/projects/view";
import { CursorPager } from "@/components/cursor-pager";
import type { Project, ProjectPage } from "@/domain/project";
import { messages } from "@/lib/messages";
import { projectPath } from "@/lib/routes";
import { ProjectMenu } from "./project-menu";

const m = messages.projects;

const capacityOf = (p: Project, notSet: string) =>
  p.contractedCapacityAc
    ? formatMegawatts(p.contractedCapacityAc, m.megawatts)
    : notSet;

/**
 * The caller's projects, newest first: a record list on phones and a table
 * from tablet up, as the design system's Record list card asks, with a link
 * to the next page while there is one. A row's menu is in the table only.
 */
// TODO(rensaar-ui#113): give a record the row's menu when RecordList has a
// place for it.
export function ProjectList({
  page,
  paged,
}: {
  page: ProjectPage;
  /** Whether this is a later page, so the first is a link away. */
  paged: boolean;
}) {
  if (page.items.length === 0 && !paged)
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
  const pager =
    paged || page.nextCursor ? (
      <CursorPager
        words={m}
        first={paged ? "/projects" : undefined}
        next={
          page.nextCursor
            ? { pathname: "/projects", query: { cursor: page.nextCursor } }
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
                fill(m.updatedOn, { date: formatDate(p.updatedAt) }),
              ]}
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
              <TableHeaderCell numeric>{m.updated}</TableHeaderCell>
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
                  className={p.contractedCapacityAc ? undefined : "text-muted"}
                >
                  {capacityOf(p, m.notSet)}
                </TableCell>
                <TableCell numeric>{formatDate(p.updatedAt)}</TableCell>
                <TableCell actions>
                  <ProjectMenu id={p.id} name={p.name} />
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
