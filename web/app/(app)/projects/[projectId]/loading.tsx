import { Page } from "@/components/page";
import { SectionsSkeleton } from "@/components/skeletons";
import { messages } from "@/lib/messages";

// The same frame as the page, so nothing jumps when it arrives.
export default function Loading() {
  return (
    <Page
      title={messages.projects.edit.title}
      trail={[{ label: messages.projects.title, href: "/projects" }]}
      backOnPhone
    >
      <SectionsSkeleton fields={[2, 3, 1]} />
    </Page>
  );
}
