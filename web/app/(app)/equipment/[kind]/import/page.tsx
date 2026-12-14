import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AppShellBody, Text } from "@rensaar/ui";
import { PageHeader } from "@/components/page-header";
import { FileImport } from "@/components/equipment/file-import";
import type { Catalog, EquipmentKind } from "@/domain/equipment";
import { messages } from "@/lib/messages";
import { kindSchema } from "@/lib/validation/equipment";

const e = messages.equipment;

export async function generateMetadata({
  params,
}: PageProps<"/equipment/[kind]/import">): Promise<Metadata> {
  const kind = kindSchema.safeParse((await params).kind);
  return { title: kind.success ? e.kinds[kind.data].import : undefined };
}

// Static per kind; the catalog comes from the address at request time. The
// backend checks the caller's right to import into it.
export default async function ImportPage({
  params,
  searchParams,
}: PageProps<"/equipment/[kind]/import">) {
  const parsed = kindSchema.safeParse((await params).kind);
  if (!parsed.success) notFound();
  return (
    <Suspense fallback={<Importer kind={parsed.data} catalog="tenant" />}>
      <CatalogImporter kind={parsed.data} searchParams={searchParams} />
    </Suspense>
  );
}

async function CatalogImporter({
  kind,
  searchParams,
}: {
  kind: EquipmentKind;
  searchParams: PageProps<"/equipment/[kind]/import">["searchParams"];
}) {
  const { catalog } = await searchParams;
  return (
    <Importer
      kind={kind}
      catalog={catalog === "global" ? "global" : "tenant"}
    />
  );
}

function Importer({
  kind,
  catalog,
}: {
  kind: EquipmentKind;
  catalog: Catalog;
}) {
  const k = e.kinds[kind];
  return (
    <>
      <PageHeader title={catalog === "global" ? k.importGlobal : k.import} />
      <AppShellBody className="grid max-w-tablet content-start gap-4">
        <Text tone="muted">
          {catalog === "global" ? k.emptyGlobalStaff : k.emptyTenantText}
        </Text>
        <FileImport kind={kind} catalog={catalog} mode={{ kind: "import" }} />
      </AppShellBody>
    </>
  );
}
