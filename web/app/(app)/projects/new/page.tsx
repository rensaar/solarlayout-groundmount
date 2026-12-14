import type { Metadata } from "next";
import { AppShellBody } from "@rensaar/ui";
import { PageHeader } from "@/components/page-header";
import { ProjectForm } from "@/components/projects/project-form";
import { messages } from "@/lib/messages";

const m = messages.projects.create;

export const metadata: Metadata = { title: m.title };

// Static: the form needs nothing from the API until it is sent.
export default function NewProjectPage() {
  return (
    <>
      <PageHeader title={m.title} />
      <AppShellBody className="grid content-start gap-4">
        <ProjectForm mode={{ kind: "create" }} />
      </AppShellBody>
    </>
  );
}
