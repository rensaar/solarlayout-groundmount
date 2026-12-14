import Link from "next/link";
import { AppShellBody, Button, EmptyState } from "@rensaar/ui";
import { SearchX } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { messages } from "@/lib/messages";

const m = messages.projects.edit;

// Another organisation's project is not found either: the API answers 404.
export default function ProjectNotFound() {
  return (
    <>
      <PageHeader title={m.title} />
      <AppShellBody className="grid content-start gap-4">
        <EmptyState
          icon={SearchX}
          title={m.notFound}
          description={m.notFoundDetail}
          titleLevel={2}
          action={
            <Button asChild>
              <Link href="/projects">{m.backToProjects}</Link>
            </Button>
          }
        />
      </AppShellBody>
    </>
  );
}
