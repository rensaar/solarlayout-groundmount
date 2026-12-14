import Link from "next/link";
import { AppShellBody, Button, EmptyState } from "@rensaar/ui";
import { SearchX } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { messages } from "@/lib/messages";

const s = messages.states;

// An address with a kind the catalog does not have.
export default function KindNotFound() {
  return (
    <>
      <PageHeader title={messages.equipment.catalogs.label} />
      <AppShellBody className="grid content-start gap-4">
        <EmptyState
          icon={SearchX}
          title={s.pageNotFound}
          description={s.pageNotFoundDetail}
          titleLevel={2}
          action={
            <Button asChild>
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
