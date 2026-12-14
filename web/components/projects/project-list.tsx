import Link from "next/link";
import {
  Button,
  EmptyState,
  PageFirst,
  PageNext,
  Pagination,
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
import { FolderOpen } from "lucide-react";
import { fill, formatDate, formatMegawatts } from "@/application/projects/view";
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
  canCreate,
}: {
  page: ProjectPage;
  /** Whether this is a later page, so the first is a link away. */
  paged: boolean;
  canCreate: boolean;
}) {
  if (page.items.length === 0 && !paged)
    return (
      <EmptyState
        icon={FolderOpen}
        title={m.emptyTitle}
        description={canCreate ? m.emptyText : m.emptyTextReadOnly}
        action={canCreate ? <NewProjectButton /> : undefined}
        titleLevel={2}
      />
    );
  return (
    <>
      <div className="tablet:hidden">
        <RecordList aria-label={m.list}>
          {page.items.map((p) => (
            <RecordListItem
              key={p.id}
              title={
                <RecordLink asChild>
                  <Link href={`/projects/${p.id}`}>{p.name}</Link>
                </RecordLink>
              }
              figure={capacityOf(p)}
              meta={fill(m.updatedOn, { date: formatDate(p.updatedAt) })}
            />
          ))}
        </RecordList>
      </div>
      <TableWrap label={m.list} className="hidden tablet:block">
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
                <TableCell>
                  <Link href={`/projects/${p.id}`}>{p.name}</Link>
                </TableCell>
                <TableCell numeric>{capacityOf(p)}</TableCell>
                <TableCell numeric>{formatDate(p.updatedAt)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableWrap>
      {paged || page.nextCursor ? (
        <Pagination label={m.pages}>
          <PageFirst asChild disabled={!paged} aria-label={m.firstPage}>
            <Link href="/projects" />
          </PageFirst>
          <PageNext asChild disabled={!page.nextCursor} aria-label={m.nextPage}>
            <Link
              href={{
                pathname: "/projects",
                query: { cursor: page.nextCursor },
              }}
            />
          </PageNext>
        </Pagination>
      ) : null}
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
