import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AppShellBody } from "@rensaar/ui";
import { PageHeader } from "@/components/page-header";
import {
  EmptyCatalog,
  ImportButton,
  ItemList,
} from "@/components/equipment/item-list";
import { ItemListSkeleton } from "@/components/equipment/skeletons";
import type { EquipmentKind } from "@/domain/equipment";
import { messages } from "@/lib/messages";
import { catalogRoutes } from "@/lib/routes";
import { kindSchema } from "@/lib/validation/equipment";
import { getItemPage } from "@/server/equipment";

const e = messages.equipment;
const routes = catalogRoutes.admin;

// A cursor this app's own links carry; anything else starts at the top.
const CURSOR = /^[A-Za-z0-9_-]{22}$/;

export async function generateMetadata({
  params,
}: PageProps<"/admin/equipment/[kind]">): Promise<Metadata> {
  const kind = kindSchema.safeParse((await params).kind);
  return { title: kind.success ? e.kinds[kind.data].title : undefined };
}

// The global catalog of 1 kind. The frame prerenders; the items stream in.
export default async function AdminKindPage({
  params,
  searchParams,
}: PageProps<"/admin/equipment/[kind]">) {
  const parsed = kindSchema.safeParse((await params).kind);
  if (!parsed.success) notFound();
  return (
    <Suspense fallback={<Frame kind={parsed.data} />}>
      <Items kind={parsed.data} searchParams={searchParams} />
    </Suspense>
  );
}

async function Items({
  kind,
  searchParams,
}: {
  kind: EquipmentKind;
  searchParams: PageProps<"/admin/equipment/[kind]">["searchParams"];
}) {
  const query = await searchParams;
  const cursor =
    typeof query.cursor === "string" && CURSOR.test(query.cursor)
      ? query.cursor
      : undefined;
  const page = await getItemPage(kind, "global", cursor);
  const k = e.kinds[kind];
  const importButton = (
    <ImportButton href={routes.import(kind)} label={k.import} />
  );
  const empty = page.items.length === 0 && cursor === undefined;
  return (
    <>
      <PageHeader title={k.title} action={empty ? undefined : importButton} />
      <AppShellBody className="grid content-start gap-4">
        <ItemList
          kind={kind}
          page={page}
          paged={cursor !== undefined}
          links={{
            item: (id) => routes.item(kind, id),
            page: (next) => ({
              pathname: routes.list(kind),
              query: next ? { cursor: next } : {},
            }),
          }}
          empty={
            <EmptyCatalog
              kind={kind}
              title={messages.admin.kinds[kind].empty}
              description={messages.admin.kinds[kind].emptyText}
              action={importButton}
            />
          }
        />
      </AppShellBody>
    </>
  );
}

/** The page while its items load: the same frame, so nothing jumps. */
function Frame({ kind }: { kind: EquipmentKind }) {
  return (
    <>
      <PageHeader title={e.kinds[kind].title} />
      <AppShellBody className="grid content-start gap-4">
        <ItemListSkeleton />
      </AppShellBody>
    </>
  );
}
