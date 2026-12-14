import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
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
import { Cpu, SolarPanel } from "lucide-react";
import { ratingOf } from "@/application/equipment/view";
import { formatDate } from "@/application/projects/view";
import type { EquipmentKind, ItemPage, SpecOf } from "@/domain/equipment";
import { messages } from "@/lib/messages";

const e = messages.equipment;
const l = e.list;

export const KIND_ICONS = { "pv-modules": SolarPanel, inverters: Cpu };

/** Where a list's links go: an item, and a page of the list by its cursor. */
export interface ListLinks {
  item(id: string): Route;
  /** The first page without a cursor, a later page with one. */
  page(cursor?: string): {
    pathname: Route;
    query: Partial<Record<string, string>>;
  };
}

/**
 * 1 catalog's items in use, newest first: a record list on phones and a
 * table from tablet up, as the design system's Record list card asks, with
 * a link to the next page while there is one. With no items, the screen's
 * own empty state.
 */
export function ItemList<K extends EquipmentKind>({
  kind,
  page,
  paged,
  links,
  empty,
}: {
  kind: K;
  page: ItemPage<SpecOf[K]>;
  /** Whether this is a later page, so the first is a link away. */
  paged: boolean;
  links: ListLinks;
  /** What the screen shows when the catalog has no items. */
  empty: ReactNode;
}) {
  const k = e.kinds[kind];
  if (page.items.length === 0 && !paged) return empty;
  return (
    <>
      <div className="tablet:hidden">
        <RecordList aria-label={k.title}>
          {page.items.map((item) => (
            <RecordListItem
              key={item.id}
              title={
                <RecordLink asChild>
                  <Link href={links.item(item.id)}>
                    {item.latest.spec.model}
                  </Link>
                </RecordLink>
              }
              figure={ratingOf(kind, item.latest.spec, e.units)}
              meta={item.latest.spec.manufacturer}
            />
          ))}
        </RecordList>
      </div>
      <TableWrap label={k.title} className="hidden tablet:block">
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell>{l.model}</TableHeaderCell>
              <TableHeaderCell>{l.manufacturer}</TableHeaderCell>
              <TableHeaderCell numeric>{l.rating}</TableHeaderCell>
              <TableHeaderCell numeric>{l.revision}</TableHeaderCell>
              <TableHeaderCell numeric>{l.updated}</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {page.items.map((item) => (
              <TableRow key={item.id}>
                <TableCell>
                  <Link href={links.item(item.id)}>
                    {item.latest.spec.model}
                  </Link>
                </TableCell>
                <TableCell>{item.latest.spec.manufacturer}</TableCell>
                <TableCell numeric>
                  {ratingOf(kind, item.latest.spec, e.units)}
                </TableCell>
                <TableCell numeric>{item.latest.number}</TableCell>
                <TableCell numeric>{formatDate(item.updatedAt)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableWrap>
      {paged || page.nextCursor ? (
        <Pagination label={l.pages}>
          <PageFirst asChild disabled={!paged} aria-label={l.firstPage}>
            <Link href={links.page()} />
          </PageFirst>
          <PageNext asChild disabled={!page.nextCursor} aria-label={l.nextPage}>
            <Link href={links.page(page.nextCursor)} />
          </PageNext>
        </Pagination>
      ) : null}
    </>
  );
}

/** An empty catalog: what belongs here, and the screen's 1 action, if any. */
export function EmptyCatalog({
  kind,
  title,
  description,
  action,
}: {
  kind: EquipmentKind;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <EmptyState
      icon={KIND_ICONS[kind]}
      title={title}
      description={description}
      action={action}
      titleLevel={2}
    />
  );
}

/** Opens the import of a file; secondary where the page has its primary. */
export function ImportButton({
  href,
  label,
  primary = true,
}: {
  href: Route;
  label: string;
  primary?: boolean;
}) {
  return (
    <Button asChild variant={primary ? "primary" : "secondary"}>
      <Link href={href}>{label}</Link>
    </Button>
  );
}
