import type { Metadata } from "next";
import Link from "next/link";
import {
  Heading,
  RecordLink,
  RecordList,
  RecordListItem,
  Text,
} from "@rensaar/ui";
import { Page } from "@/components/page";
import { EQUIPMENT_KINDS } from "@/domain/equipment";
import { messages } from "@/lib/messages";
import { catalogRoutes } from "@/lib/routes";

const a = messages.admin;

export const metadata: Metadata = { title: a.title };

// The console's home: the catalogs staff keep. Static, so it prerenders.
export default function AdminHomePage() {
  return (
    <Page title={a.title}>
      <section
        aria-labelledby="global-catalog"
        className="grid max-w-prose gap-4"
      >
        <div className="grid gap-1">
          <Heading id="global-catalog" level={2} size={4}>
            {a.catalogs}
          </Heading>
          <Text tone="muted">{a.lead}</Text>
        </div>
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
    </Page>
  );
}
