import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import Link from "next/link";
import { AppShellBody, Button, EmptyState } from "@rensaar/ui";
import { SearchX } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { ItemDetail } from "@/components/equipment/item-detail";
import {
  ArchiveItem,
  CopyItem,
  ReplaceFile,
} from "@/components/equipment/item-actions";
import { ItemDetailSkeleton } from "@/components/equipment/skeletons";
import type { EquipmentKind } from "@/domain/equipment";
import { messages } from "@/lib/messages";
import { itemPath } from "@/lib/routes";
import { itemIdPattern, kindSchema } from "@/lib/validation/equipment";
import { getEquipmentRights, getItem, getRevision } from "@/server/equipment";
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

// The model is the page's h1, so the header streams in with the item.
export default async function ItemPage({
  params,
  searchParams,
}: PageProps<"/equipment/[kind]/[itemId]">) {
  const parsed = kindSchema.safeParse((await params).kind);
  if (!parsed.success) notFound();
  return (
    <Suspense fallback={<Frame kind={parsed.data} />}>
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
  const [item, rights] = await Promise.all([
    getItem(kind, itemId),
    getEquipmentRights(),
  ]);
  if (!item) notFound();
  const shown =
    number === undefined || number === item.latest.number
      ? item.latest
      : await getRevision(kind, itemId, number);
  // A global item can be copied in; the organisation's own can be revised
  // and archived. The global catalog changes only in the admin console.
  const controls = !rights.manage ? undefined : item.catalog === "global" ? (
    <CopyItem kind={kind} source={item.id} copy={copyItem} />
  ) : (
    <>
      <ReplaceFile
        kind={kind}
        actions={{ startUpload, importFile, reviseItem }}
        id={item.id}
        version={item.version}
      />
      <ArchiveItem
        kind={kind}
        archive={archiveItem}
        id={item.id}
        version={item.version}
      />
    </>
  );
  return (
    <>
      <PageHeader title={item.latest.spec.model} />
      <AppShellBody className="grid content-start gap-4">
        {shown ? (
          <ItemDetail
            kind={kind}
            item={item}
            shown={shown}
            itemHref={(id) => itemPath(kind, id)}
            tagGlobal
            controls={controls}
            note={
              item.catalog === "tenant" && !rights.manage
                ? e.detail.readOnly
                : undefined
            }
          />
        ) : (
          // The item is there; the address names a revision it never had.
          <EmptyState
            icon={SearchX}
            title={e.detail.revisionNotFound}
            description={e.detail.revisionNotFoundDetail}
            titleLevel={2}
            action={
              <Button asChild>
                <Link href={itemPath(kind, item.id)}>
                  {e.detail.showLatest}
                </Link>
              </Button>
            }
          />
        )}
      </AppShellBody>
    </>
  );
}

function Frame({ kind }: { kind: EquipmentKind }) {
  return (
    <>
      <PageHeader title={e.kinds[kind].one} />
      <AppShellBody className="grid content-start gap-4">
        <ItemDetailSkeleton />
      </AppShellBody>
    </>
  );
}
