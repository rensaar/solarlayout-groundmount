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
import { Cpu, SolarPanel } from "lucide-react";
import { ratingOf } from "@/application/equipment/view";
import { formatDate } from "@/application/projects/view";
import type {
  Catalog,
  EquipmentKind,
  ItemPage,
  SpecOf,
} from "@/domain/equipment";
import { messages } from "@/lib/messages";
import { importPath, itemPath, kindPath } from "@/lib/routes";

const e = messages.equipment;
const l = e.list;

export const KIND_ICONS = { "pv-modules": SolarPanel, inverters: Cpu };

/**
 * 1 catalog's items in use, newest first: a record list on phones and a
 * table from tablet up, as the design system's Record list card asks, with
 * a link to the next page while there is one.
 */
export function ItemList<K extends EquipmentKind>({
  kind,
  catalog,
  page,
  paged,
  canImport,
}: {
  kind: K;
  catalog: Catalog;
  page: ItemPage<SpecOf[K]>;
  /** Whether this is a later page, so the first is a link away. */
  paged: boolean;
  /** Whether the caller may import into this catalog. */
  canImport: boolean;
}) {
  const k = e.kinds[kind];
  if (page.items.length === 0 && !paged) {
    const description =
      catalog === "global"
        ? canImport
          ? k.emptyGlobalStaff
          : k.emptyGlobalText
        : canImport
          ? k.emptyTenantText
          : k.emptyTenantReadOnly;
    return (
      <EmptyState
        icon={KIND_ICONS[kind]}
        title={catalog === "global" ? k.emptyGlobal : k.emptyTenant}
        description={description}
        action={
          canImport ? <ImportButton kind={kind} catalog={catalog} /> : undefined
        }
        titleLevel={2}
      />
    );
  }
  const first = { pathname: kindPath(kind), query: { catalog } };
  return (
    <>
      <div className="tablet:hidden">
        <RecordList aria-label={k.title}>
          {page.items.map((item) => (
            <RecordListItem
              key={item.id}
              title={
                <RecordLink asChild>
                  <Link href={itemPath(kind, item.id)}>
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
                  <Link href={itemPath(kind, item.id)}>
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
            <Link href={first} />
          </PageFirst>
          <PageNext asChild disabled={!page.nextCursor} aria-label={l.nextPage}>
            <Link
              href={{
                ...first,
                query: { catalog, cursor: page.nextCursor },
              }}
            />
          </PageNext>
        </Pagination>
      ) : null}
    </>
  );
}

/** Opens the import of a file; secondary where the page has its primary. */
export function ImportButton({
  kind,
  catalog,
  primary = true,
}: {
  kind: EquipmentKind;
  catalog: Catalog;
  primary?: boolean;
}) {
  const k = e.kinds[kind];
  return (
    <Button asChild variant={primary ? "primary" : "secondary"}>
      <Link
        href={{
          pathname: importPath(kind),
          query: catalog === "global" ? { catalog } : {},
        }}
      >
        {catalog === "global" ? k.importGlobal : k.import}
      </Link>
    </Button>
  );
}
