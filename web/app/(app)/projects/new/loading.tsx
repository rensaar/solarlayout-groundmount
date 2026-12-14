import { AppShellBody } from "@rensaar/ui";
import { PageHeader } from "@/components/page-header";
import { ProjectFormSkeleton } from "@/components/projects/project-skeletons";
import { messages } from "@/lib/messages";

export default function Loading() {
  return (
    <>
      <PageHeader title={messages.projects.create.title} />
      <AppShellBody className="grid content-start gap-4">
        <ProjectFormSkeleton />
      </AppShellBody>
    </>
  );
}
