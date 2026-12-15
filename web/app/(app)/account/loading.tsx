import { Page } from "@/components/page";
import { AccountDetailsSkeleton } from "./skeleton";
import { messages } from "@/lib/messages";

// The same frame as the page, so nothing jumps when it arrives.
export default function Loading() {
  return (
    <Page title={messages.account.title}>
      <AccountDetailsSkeleton />
    </Page>
  );
}
