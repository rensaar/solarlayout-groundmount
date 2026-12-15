import Link from "next/link";
import type { ReactNode } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  CardTitle,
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
  formatFileSize,
} from "@rensaar/ui";
import { SearchX } from "lucide-react";
import {
  inverterRows,
  pvModuleRows,
  type SpecRow,
} from "@/application/equipment/view";
import { fill, formatDate } from "@/application/projects/view";
import { DetailsCard } from "@/components/details-card";
import { catalogTrail } from "@/components/equipment/trail";
import { Page } from "@/components/page";
import { DetailsSkeleton } from "@/components/skeletons";
import type {
  EquipmentItem,
  EquipmentKind,
  InverterSpec,
  PvModuleSpec,
  Revision,
  SpecOf,
} from "@/domain/equipment";
import { messages } from "@/lib/messages";
import { catalogRoutes, type Scope } from "@/lib/routes";

const e = messages.equipment;
const d = e.detail;

/**
 * An item's page: the spec of the revision shown (the latest, or one a
 * design pins), its source file and every revision. The screen passes the
 * changes the caller may make; an archived item shows none of them.
 */
export function ItemView<K extends EquipmentKind>({
  kind,
  scope,
  item,
  shown,
  controls,
}: {
  kind: K;
  scope: Scope;
  item: EquipmentItem<SpecOf[K]>;
  /** Null when the address names a revision the item never had. */
  shown: Revision<SpecOf[K]> | null | undefined;
  /** The buttons for the changes the caller may make. */
  controls: ReactNode;
}) {
  const routes = catalogRoutes[scope];
  const href = (number: number) =>
    ({
      pathname: routes.item(kind, item.id),
      query: number === item.latest.number ? {} : { revision: number },
    }) as const;
  const place = {
    title: item.latest.spec.model,
    trail: catalogTrail(scope, kind),
  };

  if (!shown)
    return (
      <Page {...place}>
        <Card>
          <EmptyState
            icon={SearchX}
            title={d.revisionNotFound}
            description={d.revisionNotFoundDetail}
            titleLevel={2}
            action={
              <Button asChild variant="primary">
                <Link href={href(item.latest.number)}>{d.showLatest}</Link>
              </Button>
            }
          />
        </Card>
      </Page>
    );

  const rows: SpecRow[] =
    kind === "pv-modules"
      ? pvModuleRows(shown.spec as PvModuleSpec, e)
      : inverterRows(shown.spec as InverterSpec, e);
  return (
    <Page
      {...place}
      badge={
        <>
          {/* The admin console shows the global catalog only. */}
          {scope === "tenant" && item.catalog === "global" ? (
            <Badge tone="brand">{d.global}</Badge>
          ) : null}
          {item.archivedAt ? <Badge>{d.archived}</Badge> : null}
        </>
      }
      actions={item.archivedAt ? undefined : controls}
    >
      {item.archivedAt ? (
        <Alert>
          {fill(d.archivedOn, { date: formatDate(item.archivedAt) })}
        </Alert>
      ) : null}
      {shown.number !== item.latest.number ? (
        <Alert
          actions={<Link href={href(item.latest.number)}>{d.showLatest}</Link>}
        >
          {fill(d.viewing, {
            number: shown.number,
            latest: item.latest.number,
          })}
        </Alert>
      ) : null}
      {item.copiedFrom ? (
        <p>
          <Link href={routes.item(kind, item.copiedFrom)}>{d.copiedFrom}</Link>
        </p>
      ) : null}

      <DetailsCard
        title={fill(d.specOf, { number: shown.number })}
        name={d.spec}
        rows={[
          ...rows.map((row) => ({
            label: row.label,
            value: row.value,
            numeric: !row.text,
          })),
          { label: d.file, value: <code>{shown.file.name}</code> },
          { label: d.digest, value: <code>{shown.file.sha256}</code> },
        ]}
      />
      <Revisions item={item} shown={shown.number} href={href} />
    </Page>
  );
}

function Revisions({
  item,
  shown,
  href,
}: {
  item: EquipmentItem<SpecOf[EquipmentKind]>;
  shown: number;
  href(number: number): {
    pathname: ReturnType<(typeof catalogRoutes)[Scope]["item"]>;
    query: { revision?: number };
  };
}) {
  return (
    <section aria-label={d.revisions}>
      <Card>
        <CardHeader>
          <CardTitle level={2}>{d.revisions}</CardTitle>
        </CardHeader>
        <RecordList
          aria-label={d.revisions}
          className="border-0 shadow-none tablet:hidden"
        >
          {item.revisions.map((r) => (
            <RecordListItem
              key={r.number}
              title={
                <RecordLink asChild>
                  <Link href={href(r.number)}>
                    {fill(e.list.revisionNumber, { number: r.number })}
                  </Link>
                </RecordLink>
              }
              meta={[
                r.file.name,
                formatFileSize(r.file.sizeBytes),
                formatDate(r.createdAt),
              ]}
            />
          ))}
        </RecordList>
        <TableWrap plain label={d.revisions} className="hidden tablet:flex">
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{d.revision}</TableHeaderCell>
                <TableHeaderCell>{d.file}</TableHeaderCell>
                <TableHeaderCell numeric>{d.size}</TableHeaderCell>
                <TableHeaderCell numeric>{d.imported}</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {item.revisions.map((r) => (
                <TableRow key={r.number}>
                  <TableCell main>
                    <Link
                      href={href(r.number)}
                      aria-current={r.number === shown ? "page" : undefined}
                    >
                      {fill(e.list.revisionNumber, { number: r.number })}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <code>{r.file.name}</code>
                  </TableCell>
                  <TableCell numeric>
                    {formatFileSize(r.file.sizeBytes)}
                  </TableCell>
                  <TableCell numeric>{formatDate(r.createdAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableWrap>
      </Card>
    </section>
  );
}

/** The page while its item loads: the same frame, so nothing jumps. */
export function ItemFrame({
  kind,
  scope,
}: {
  kind: EquipmentKind;
  scope: Scope;
}) {
  return (
    <Page title={e.kinds[kind].one} trail={catalogTrail(scope, kind)}>
      <DetailsSkeleton count={8} />
    </Page>
  );
}
