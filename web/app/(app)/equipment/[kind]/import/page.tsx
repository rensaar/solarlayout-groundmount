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
  const k = e.kinds[parsed.data];
  return (
    <>
      <PageHeader title={k.import} />
      <AppShellBody className="grid max-w-tablet content-start gap-4">
        <Text tone="muted">{k.emptyTenantText}</Text>
        <FileImport
          kind={parsed.data}
          actions={{ startUpload, importFile, reviseItem }}
          mode={{ kind: "import" }}
        />
      </AppShellBody>
    </>
  );
}
