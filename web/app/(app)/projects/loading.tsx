import { Page } from "@/components/page";
import { ListSkeleton } from "@/components/skeletons";
import { messages } from "@/lib/messages";

// The same frame as the page, so nothing jumps when it arrives.
export default function Loading() {
  return (
    <Page
      title={messages.projects.title}
      description={messages.projects.description}
    >
      <ListSkeleton />
    </Page>
  );
}
