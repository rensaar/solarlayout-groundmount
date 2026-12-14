import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShellBody, Text } from "@rensaar/ui";
import { PageHeader } from "@/components/page-header";
import { FileImport } from "@/components/equipment/file-import";
import { messages } from "@/lib/messages";
import { kindSchema } from "@/lib/validation/equipment";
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
  return (
    <>
      <PageHeader title={e.kinds[kind].import} />
      <AppShellBody className="grid max-w-tablet content-start gap-4">
        <Text tone="muted">{messages.admin.kinds[kind].emptyText}</Text>
        <FileImport
          kind={kind}
          actions={{ startUpload, importFile, reviseItem }}
          mode={{ kind: "import" }}
        />
      </AppShellBody>
    </>
  );
}
