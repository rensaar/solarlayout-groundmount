import { PageHeader } from "@/components/page-header";
import { messages } from "@/lib/messages";

// The page is static; its frame stands in for the moment it takes to arrive.
export default function Loading() {
  return <PageHeader title={messages.admin.title} />;
}
