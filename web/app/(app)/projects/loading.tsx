import { AppShellBody } from "@rensaar/ui";
import { PageHeader } from "@/components/page-header";
import { ProjectListSkeleton } from "@/components/projects/project-skeletons";
import { messages } from "@/lib/messages";

// The same frame as the page, so nothing jumps when it arrives.
export default function Loading() {
  return (
    <>
      <PageHeader title={messages.projects.title} />
      <AppShellBody className="grid content-start gap-4">
        <ProjectListSkeleton />
      </AppShellBody>
    </>
  );
}
