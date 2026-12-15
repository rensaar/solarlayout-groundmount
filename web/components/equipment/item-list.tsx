import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  Button,
  Card,
  EmptyState,
  InverterArt,
  RecordLink,
  RecordList,
  RecordListItem,
  SolarFieldArt,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  TableWrap,
} from "@rensaar/ui";
import { ratingOf } from "@/application/equipment/view";
import { formatDate } from "@/application/projects/view";
import { CursorPager } from "@/components/cursor-pager";
import type { EquipmentKind, ItemPage, SpecOf } from "@/domain/equipment";
import { messages } from "@/lib/messages";

const e = messages.equipment;
const l = e.list;

const KIND_ART = {
  "pv-modules": <SolarFieldArt />,
  inverters: <InverterArt />,
};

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
  const pager =
    paged || page.nextCursor ? (
      <CursorPager
        words={l}
        first={paged ? links.page() : undefined}
        next={page.nextCursor ? links.page(page.nextCursor) : undefined}
      />
    ) : undefined;
  return (
    <>
      <div className="grid gap-4 tablet:hidden">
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
              meta={[
                item.latest.spec.manufacturer,
                ratingOf(kind, item.latest.spec, e.units),
              ]}
            />
          ))}
        </RecordList>
        {pager}
      </div>
      <TableWrap label={k.title} footer={pager} className="hidden tablet:flex">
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
                <TableCell main>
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
    <Card>
      <EmptyState
        art={KIND_ART[kind]}
        title={title}
        description={description}
        action={action}
        titleLevel={2}
      />
    </Card>
  );
}

/** Opens the import of a file. */
export function ImportButton({ href, label }: { href: Route; label: string }) {
  return (
    <Button asChild variant="primary">
      <Link href={href}>{label}</Link>
    </Button>
  );
}
