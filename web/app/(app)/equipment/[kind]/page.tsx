import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AppShellBody, Tab, TabList, TabPanel, Tabs } from "@rensaar/ui";
import { PageHeader } from "@/components/page-header";
import {
  EmptyCatalog,
  ImportButton,
  ItemList,
} from "@/components/equipment/item-list";
import { ItemListSkeleton } from "@/components/equipment/skeletons";
import type { Catalog, EquipmentKind } from "@/domain/equipment";
import { messages } from "@/lib/messages";
import { importPath, itemPath, kindPath } from "@/lib/routes";
import { kindSchema } from "@/lib/validation/equipment";
import { getEquipmentRights, getItemPage } from "@/server/equipment";

const e = messages.equipment;

// A cursor this app's own links carry; anything else starts at the top.
const CURSOR = /^[A-Za-z0-9_-]{22}$/;

export async function generateMetadata({
  params,
}: PageProps<"/equipment/[kind]">): Promise<Metadata> {
  const kind = kindSchema.safeParse((await params).kind);
  return { title: kind.success ? e.kinds[kind.data].title : undefined };
}

// The frame prerenders; both catalogs' first pages and the caller's rights
// stream in at request time. The tab a link names opens first, at the page
// its cursor names; the other starts at the top.
export default async function EquipmentPage({
  params,
  searchParams,
}: PageProps<"/equipment/[kind]">) {
  const parsed = kindSchema.safeParse((await params).kind);
  if (!parsed.success) notFound();
  return (
    <Suspense fallback={<Frame kind={parsed.data} />}>
      <Catalogs kind={parsed.data} searchParams={searchParams} />
    </Suspense>
  );
}

async function Catalogs({
  kind,
  searchParams,
}: {
  kind: EquipmentKind;
  searchParams: PageProps<"/equipment/[kind]">["searchParams"];
}) {
  const query = await searchParams;
  const open: Catalog = query.catalog === "global" ? "global" : "tenant";
  const cursor =
    typeof query.cursor === "string" && CURSOR.test(query.cursor)
      ? query.cursor
      : undefined;
  const after = (catalog: Catalog) => (catalog === open ? cursor : undefined);
  const [tenant, global, rights] = await Promise.all([
    getItemPage(kind, "tenant", after("tenant")),
    getItemPage(kind, "global", after("global")),
    getEquipmentRights(),
  ]);
  const pages = { tenant, global };
  const k = e.kinds[kind];
  const importButton = (
    <ImportButton href={importPath(kind)} label={k.import} />
  );
  // The organisation's catalog, for anyone who may add to it; the global
  // one is read-only here, kept by platform staff in the admin console.
  const empty = {
    tenant: (
      <EmptyCatalog
        kind={kind}
        title={k.emptyTenant}
        description={rights.manage ? k.emptyTenantText : k.emptyTenantReadOnly}
        action={rights.manage ? importButton : undefined}
      />
    ),
    global: (
      <EmptyCatalog
        kind={kind}
        title={k.emptyGlobal}
        description={k.emptyGlobalText}
      />
    ),
  };
  const links = (catalog: Catalog) => ({
    item: (id: string) => itemPath(kind, id),
    page: (cursor?: string) => ({
      pathname: kindPath(kind),
      query: cursor ? { catalog, cursor } : { catalog },
    }),
  });
  const noTenantItems =
    tenant.items.length === 0 && after("tenant") === undefined;
  return (
    <>
      <PageHeader
        title={k.title}
        action={rights.manage && !noTenantItems ? importButton : undefined}
      />
      <AppShellBody className="grid content-start gap-4">
        <Tabs defaultValue={open}>
          <TabList aria-label={e.catalogs.label}>
            <Tab value="tenant">{e.catalogs.tenant}</Tab>
            <Tab value="global">{e.catalogs.global}</Tab>
          </TabList>
          {(["tenant", "global"] as const).map((catalog) => (
            <TabPanel key={catalog} value={catalog} className="grid gap-4 pt-4">
              <ItemList
                kind={kind}
                page={pages[catalog]}
                paged={after(catalog) !== undefined}
                links={links(catalog)}
                empty={empty[catalog]}
              />
            </TabPanel>
          ))}
        </Tabs>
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
