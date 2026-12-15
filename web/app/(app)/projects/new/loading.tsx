import { Page } from "@/components/page";
import { FormSkeleton } from "@/components/skeletons";
import { messages } from "@/lib/messages";

// The same frame as the page, so nothing jumps when it arrives.
export default function Loading() {
  return (
    <Page
      title={messages.projects.create.title}
      trail={[{ label: messages.projects.title, href: "/projects" }]}
    >
      <FormSkeleton />
    </Page>
  );
}
