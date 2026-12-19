import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FileImport } from "@/components/equipment/file-import";
import { catalogTrail } from "@/components/equipment/trail";
import { Page } from "@/components/page";
import { messages } from "@/lib/messages";
import { kindSchema } from "@/lib/validation/equipment";
import { getFileLimit } from "@/server/equipment";
import { importFile, reviseItem, startUpload } from "../../actions";

const e = messages.equipment;

export async function generateMetadata({
  params,
}: PageProps<"/equipment/[kind]/import">): Promise<Metadata> {
  const kind = kindSchema.safeParse((await params).kind);
  return { title: kind.success ? e.kinds[kind.data].import : undefined };
}

// Into the organisation's catalog; the backend checks the caller's role.
// The global catalog takes files only in the admin console.
export default async function ImportPage({
  params,
}: PageProps<"/equipment/[kind]/import">) {
  const parsed = kindSchema.safeParse((await params).kind);
  if (!parsed.success) notFound();
  const kind = parsed.data;
  const limit = await getFileLimit();
  const k = e.kinds[kind];
  return (
    <Page
      title={k.import}
      trail={catalogTrail("tenant", kind)}
      description={k.emptyTenantText}
    >
      <FileImport
        className="max-w-prose"
        kind={kind}
        actions={{ startUpload, importFile, reviseItem }}
        mode={{ kind: "import" }}
        limit={limit}
      />
    </Page>
  );
}
