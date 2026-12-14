import type { Metadata } from "next";
import Link from "next/link";
import { AppShellBody, Button, EmptyState } from "@rensaar/ui";
import { ShieldX } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { messages } from "@/lib/messages";

const a = messages.admin;

export const metadata: Metadata = { title: a.noAccess };

// proxy.ts shows this page, with a 403, to a signed-in person who opens an
// admin console address without the staff claim. The h1 names the place
// they tried to reach; the way back is their projects.
export default function NoAccessPage() {
  return (
    <>
      <PageHeader title={a.title} />
      <AppShellBody className="grid content-start gap-4">
        <EmptyState
          icon={ShieldX}
          title={a.noAccess}
          description={a.noAccessDetail}
          titleLevel={2}
          action={
            <Button asChild variant="primary">
              <Link href="/projects">
                {messages.projects.edit.backToProjects}
              </Link>
            </Button>
          }
        />
      </AppShellBody>
    </>
  );
}
