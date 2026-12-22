import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ItemFrame, ItemView } from "@/components/equipment/item-view";
import {
  ArchiveItem,
  CopyItem,
  ReplaceFile,
} from "@/components/equipment/item-actions";
import type { EquipmentKind } from "@/domain/equipment";
import { messages } from "@/lib/messages";
import { itemIdPattern, kindSchema } from "@/lib/validation/equipment";
import { getFileLimit, getItem, getRevision } from "@/server/equipment";
import {
  archiveItem,
  copyItem,
  importFile,
  reviseItem,
  startUpload,
} from "../../actions";

const e = messages.equipment;

export async function generateMetadata({
  params,
}: PageProps<"/equipment/[kind]/[itemId]">): Promise<Metadata> {
  const kind = kindSchema.safeParse((await params).kind);
  return { title: kind.success ? e.kinds[kind.data].one : undefined };
}

const REVISION = /^[1-9][0-9]{0,8}$/;

// The model is the page's h1, so it streams in with the item.
export default async function ItemPage({
  params,
  searchParams,
}: PageProps<"/equipment/[kind]/[itemId]">) {
  const parsed = kindSchema.safeParse((await params).kind);
  if (!parsed.success) notFound();
  return (
    <Suspense fallback={<ItemFrame kind={parsed.data} scope="tenant" />}>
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
} & Pick<PageProps<"/equipment/[kind]/[itemId]">, "params" | "searchParams">) {
  const { itemId } = await params;
  if (!itemIdPattern(kind).test(itemId)) notFound();
  const { revision } = await searchParams;
  const number =
    typeof revision === "string" && REVISION.test(revision)
      ? Number(revision)
      : undefined;
  const item = await getItem(kind, itemId);
  if (!item) notFound();
  const shown =
    number === undefined || number === item.latest.number
      ? item.latest
      : await getRevision(kind, itemId, number);
  // A global item can be copied in; the organisation's own can be revised
  // and archived (admins and members both may, ADR 034). The global catalog
  // changes only in the admin console.
  const controls =
    item.catalog === "global" ? (
      <CopyItem kind={kind} source={item.id} actions={{ copy: copyItem }} />
    ) : (
      <>
        <ReplaceFile
          kind={kind}
          actions={{ startUpload, importFile, reviseItem }}
          id={item.id}
          version={item.version}
          limit={await getFileLimit()}
        />
        <ArchiveItem
          kind={kind}
          actions={{ archive: archiveItem }}
          id={item.id}
          version={item.version}
        />
      </>
    );
  return (
    <ItemView
      kind={kind}
      scope="tenant"
      item={item}
      shown={shown}
      controls={controls}
    />
  );
}
