import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ItemFrame, ItemView } from "@/components/equipment/item-view";
import { ArchiveItem, ReplaceFile } from "@/components/equipment/item-actions";
import type { EquipmentKind } from "@/domain/equipment";
import { messages } from "@/lib/messages";
import { itemIdPattern, kindSchema } from "@/lib/validation/equipment";
import { getFileLimit, getItem, getRevision } from "@/server/equipment";
import {
  archiveItem,
  importFile,
  reviseItem,
  startUpload,
} from "../../actions";

const e = messages.equipment;

export async function generateMetadata({
  params,
}: PageProps<"/admin/equipment/[kind]/[itemId]">): Promise<Metadata> {
  const kind = kindSchema.safeParse((await params).kind);
  return { title: kind.success ? e.kinds[kind.data].one : undefined };
}

const REVISION = /^[1-9][0-9]{0,8}$/;

// A global item, with the changes staff make to it. The model is the
// page's h1, so it streams in with the item.
export default async function AdminItemPage({
  params,
  searchParams,
}: PageProps<"/admin/equipment/[kind]/[itemId]">) {
  const parsed = kindSchema.safeParse((await params).kind);
  if (!parsed.success) notFound();
  return (
    <Suspense fallback={<ItemFrame kind={parsed.data} scope="admin" />}>
      <Item kind={parsed.data} params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Item({
  kind,
  params,
  searchParams,
}: {
  kind: EquipmentKind;
} & Pick<
  PageProps<"/admin/equipment/[kind]/[itemId]">,
  "params" | "searchParams"
>) {
  const { itemId } = await params;
  if (!itemIdPattern(kind).test(itemId)) notFound();
  const { revision } = await searchParams;
  const number =
    typeof revision === "string" && REVISION.test(revision)
      ? Number(revision)
      : undefined;
  const item = await getItem(kind, itemId);
  // The console keeps the global catalog only; an organisation's item is
  // not one of its pages.
  if (!item || item.catalog !== "global") notFound();
  const [shown, limit] = await Promise.all([
    number === undefined || number === item.latest.number
      ? item.latest
      : getRevision(kind, itemId, number),
    getFileLimit(),
  ]);
  return (
    <ItemView
      kind={kind}
      scope="admin"
      item={item}
      shown={shown}
      controls={
        <>
          <ReplaceFile
            kind={kind}
            actions={{ startUpload, importFile, reviseItem }}
            id={item.id}
            version={item.version}
            limit={limit}
          />
          <ArchiveItem
            kind={kind}
            actions={{ archive: archiveItem }}
            id={item.id}
            version={item.version}
          />
        </>
      }
    />
  );
}
