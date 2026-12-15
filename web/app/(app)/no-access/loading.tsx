import { Page } from "@/components/page";
import { messages } from "@/lib/messages";

// The page is static; its frame stands in for the moment it takes to arrive.
export default function Loading() {
  return <Page title={messages.admin.title} />;
}
