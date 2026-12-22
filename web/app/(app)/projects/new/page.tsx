import type { Metadata } from "next";
import { Page } from "@/components/page";
import { NewProjectForm } from "@/components/projects/new-project-form";
import { messages } from "@/lib/messages";

const m = messages.projects.create;

export const metadata: Metadata = { title: m.title };

// Static: the form needs nothing from the API until it is sent.
export default function NewProjectPage() {
  return (
    <Page
      title={m.title}
      trail={[{ label: messages.projects.title, href: "/projects" }]}
      backOnPhone
    >
      <NewProjectForm />
    </Page>
  );
}
