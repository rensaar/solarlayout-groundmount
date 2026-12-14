import Link from "next/link";
import {
  Alert,
  DescriptionDetails,
  DescriptionItem,
  DescriptionList,
  DescriptionTerm,
  Heading,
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
  Tag,
  formatFileSize,
} from "@rensaar/ui";
import {
  inverterRows,
  pvModuleRows,
  type SpecRow,
} from "@/application/equipment/view";
import { fill, formatDate } from "@/application/projects/view";
import type {
  EquipmentItem,
  EquipmentKind,
  InverterSpec,
  PvModuleSpec,
  Revision,
  SpecOf,
} from "@/domain/equipment";
import { messages } from "@/lib/messages";
import { itemPath } from "@/lib/routes";
import { ArchiveItem, CopyItem, ReplaceFile } from "./item-actions";

const e = messages.equipment;
const d = e.detail;

export interface ItemRights {
  manage: boolean;
  manageGlobal: boolean;
}

/**
 * 1 item: the spec of the revision shown (the latest, or one a design
 * pins), its source file, every revision, and the changes the caller's
 * rights allow. An archived item takes none of them.
 */
export function ItemDetail<K extends EquipmentKind>({
  kind,
  item,
  shown,
  rights,
}: {
  kind: K;
  item: EquipmentItem<SpecOf[K]>;
  shown: Revision<SpecOf[K]>;
  rights: ItemRights;
}) {
  const global = item.catalog === "global";
  const archived = item.archivedAt !== undefined;
  const owns = global ? rights.manageGlobal : rights.manage;
  const rows: SpecRow[] =
    kind === "pv-modules"
      ? pvModuleRows(shown.spec as PvModuleSpec, e)
      : inverterRows(shown.spec as InverterSpec, e);
  const href = (number: number) =>
    ({
      pathname: itemPath(kind, item.id),
      query: number === item.latest.number ? {} : { revision: number },
    }) as const;

  return (
    <div className="grid gap-6">
      {global || archived ? (
        <div className="flex flex-wrap gap-2">
          {global ? <Tag tone="accent">{d.global}</Tag> : null}
          {archived ? <Tag tone="neutral">{d.archived}</Tag> : null}
        </div>
      ) : null}

      {item.archivedAt ? (
        <Alert tone="info">
          {fill(d.archivedOn, { date: formatDate(item.archivedAt) })}
        </Alert>
      ) : null}
      {shown.number !== item.latest.number ? (
        <Alert tone="info">
          {fill(d.viewing, {
            number: shown.number,
            latest: item.latest.number,
          })}
          <Link className="ml-2" href={href(item.latest.number)}>
            {d.showLatest}
          </Link>
        </Alert>
      ) : null}
      {item.copiedFrom ? (
        <p>
          <Link href={itemPath(kind, item.copiedFrom)}>{d.copiedFrom}</Link>
        </p>
      ) : null}

      {archived ? null : (
        <div className="flex flex-col gap-2 tablet:flex-row tablet:flex-wrap *:w-full tablet:*:w-auto">
          {global && rights.manage ? (
            <CopyItem kind={kind} source={item.id} />
          ) : null}
          {owns ? (
            <>
              <ReplaceFile
                kind={kind}
                catalog={item.catalog}
                id={item.id}
                version={item.version}
              />
              <ArchiveItem
                kind={kind}
                catalog={item.catalog}
                id={item.id}
                version={item.version}
              />
            </>
          ) : null}
        </div>
      )}
      {!global && !rights.manage ? (
        <Alert tone="info">{d.readOnly}</Alert>
      ) : null}

      <section aria-label={d.spec} className="grid gap-3">
        <Heading level={2} size={5}>
          {fill(d.specOf, { number: shown.number })}
        </Heading>
        <DescriptionList>
          {rows.map((row) => (
            <DescriptionItem key={row.label}>
              <DescriptionTerm>{row.label}</DescriptionTerm>
              <DescriptionDetails numeric={!row.text}>
                {row.value}
              </DescriptionDetails>
            </DescriptionItem>
          ))}
          <DescriptionItem>
            <DescriptionTerm>{d.file}</DescriptionTerm>
            <DescriptionDetails>
              <code>{shown.file.name}</code>
            </DescriptionDetails>
          </DescriptionItem>
          <DescriptionItem>
            <DescriptionTerm>{d.digest}</DescriptionTerm>
            <DescriptionDetails>
              <code>{shown.file.sha256}</code>
            </DescriptionDetails>
          </DescriptionItem>
        </DescriptionList>
      </section>

      <section aria-label={d.revisions} className="grid gap-3">
        <Heading level={2} size={5}>
          {d.revisions}
        </Heading>
        <div className="tablet:hidden">
          <RecordList aria-label={d.revisions}>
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
                figure={formatFileSize(r.file.sizeBytes)}
                meta={`${r.file.name} · ${formatDate(r.createdAt)}`}
              />
            ))}
          </RecordList>
        </div>
        <TableWrap label={d.revisions} className="hidden tablet:block">
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell numeric>{d.revision}</TableHeaderCell>
                <TableHeaderCell>{d.file}</TableHeaderCell>
                <TableHeaderCell numeric>{d.size}</TableHeaderCell>
                <TableHeaderCell numeric>{d.imported}</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {item.revisions.map((r) => (
                <TableRow key={r.number}>
                  <TableCell numeric>
                    <Link
                      href={href(r.number)}
                      aria-current={
                        r.number === shown.number ? "page" : undefined
                      }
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
      </section>
    </div>
  );
}
