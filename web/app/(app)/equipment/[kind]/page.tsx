import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AppShellBody, Tab, TabList, TabPanel, Tabs } from "@rensaar/ui";
import { PageHeader } from "@/components/page-header";
import { ImportButton, ItemList } from "@/components/equipment/item-list";
import { ItemListSkeleton } from "@/components/equipment/skeletons";
import type { Catalog, EquipmentKind } from "@/domain/equipment";
import { messages } from "@/lib/messages";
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
  const canImport = { tenant: rights.manage, global: rights.manageGlobal };
  const empty = tenant.items.length === 0 && after("tenant") === undefined;
  return (
    <>
      <PageHeader
        title={e.kinds[kind].title}
        action={
          rights.manage && !empty ? (
            <ImportButton kind={kind} catalog="tenant" />
          ) : undefined
        }
      />
      <AppShellBody className="grid content-start gap-4">
        <Tabs defaultValue={open}>
          <TabList aria-label={e.catalogs.label}>
            <Tab value="tenant">{e.catalogs.tenant}</Tab>
            <Tab value="global">{e.catalogs.global}</Tab>
          </TabList>
          {(["tenant", "global"] as const).map((catalog) => (
            <TabPanel key={catalog} value={catalog} className="grid gap-4 pt-4">
              {catalog === "global" &&
              rights.manageGlobal &&
              global.items.length > 0 ? (
                <div>
                  <ImportButton kind={kind} catalog="global" primary={false} />
                </div>
              ) : null}
              <ItemList
                kind={kind}
                catalog={catalog}
                page={pages[catalog]}
                paged={after(catalog) !== undefined}
                canImport={canImport[catalog]}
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
