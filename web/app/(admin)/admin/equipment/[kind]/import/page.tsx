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
}: PageProps<"/admin/equipment/[kind]/import">): Promise<Metadata> {
  const kind = kindSchema.safeParse((await params).kind);
  return { title: kind.success ? e.kinds[kind.data].import : undefined };
}

// Into the global catalog; the admin API checks the staff claim.
export default async function AdminImportPage({
  params,
}: PageProps<"/admin/equipment/[kind]/import">) {
  const parsed = kindSchema.safeParse((await params).kind);
  if (!parsed.success) notFound();
  const kind = parsed.data;
  const limit = await getFileLimit();
  return (
    <Page
      title={e.kinds[kind].import}
      trail={catalogTrail("admin", kind)}
      description={messages.admin.kinds[kind].emptyText}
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
