import Link from "next/link";
import {
  Button,
  Card,
  EmptyState,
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
import { SiteBoundaryArt } from "@solarlayout/ui/site/site-boundary-art";
import { fill, formatDate, formatMegawatts } from "@/application/projects/view";
import { CursorPager } from "@/components/cursor-pager";
import type { Project, ProjectPage } from "@/domain/project";
import { messages } from "@/lib/messages";

const m = messages.projects;

const capacityOf = (p: Project) =>
  p.contractedCapacityAc
    ? formatMegawatts(p.contractedCapacityAc, m.megawatts)
    : m.notSet;

/**
 * The caller's projects, newest first: a record list on phones and a table
 * from tablet up, as the design system's Record list card asks, with a link
 * to the next page while there is one.
 */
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
                  <Link href={`/projects/${p.id}`}>{p.name}</Link>
                </RecordLink>
              }
              meta={[
                capacityOf(p),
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
            </TableRow>
          </TableHead>
          <TableBody>
            {page.items.map((p) => (
              <TableRow key={p.id}>
                <TableCell main>
                  <Link href={`/projects/${p.id}`}>{p.name}</Link>
                </TableCell>
                <TableCell numeric>{capacityOf(p)}</TableCell>
                <TableCell numeric>{formatDate(p.updatedAt)}</TableCell>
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
      <Link href="/projects/new">{m.new}</Link>
    </Button>
  );
}
