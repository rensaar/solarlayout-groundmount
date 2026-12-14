import type { Metadata } from "next";
import Link from "next/link";
import {
  AppShellBody,
  Heading,
  RecordLink,
  RecordList,
  RecordListItem,
  Text,
} from "@rensaar/ui";
import { PageHeader } from "@/components/page-header";
import { EQUIPMENT_KINDS } from "@/domain/equipment";
import { messages } from "@/lib/messages";
import { catalogRoutes } from "@/lib/routes";

const a = messages.admin;

export const metadata: Metadata = { title: a.title };

// The console's home: the catalogs staff keep. Static, so it prerenders.
export default function AdminHomePage() {
  return (
    <>
      <PageHeader title={a.title} />
      <AppShellBody className="grid max-w-tablet content-start gap-4">
        <section aria-labelledby="global-catalog" className="grid gap-3">
          <Heading id="global-catalog" level={2} size={5}>
            {a.catalogs}
          </Heading>
          <Text tone="muted">{a.lead}</Text>
          <RecordList aria-label={a.catalogs}>
            {EQUIPMENT_KINDS.map((kind) => (
              <RecordListItem
                key={kind}
                title={
                  <RecordLink asChild>
                    <Link href={catalogRoutes.admin.list(kind)}>
                      {messages.equipment.kinds[kind].title}
                    </Link>
                  </RecordLink>
                }
              />
            ))}
          </RecordList>
        </section>
      </AppShellBody>
    </>
  );
}
