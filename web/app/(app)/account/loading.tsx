import { AppShellBody } from "@rensaar/ui";
import { PageHeader } from "@/components/page-header";
import { messages } from "@/lib/messages";
import { AccountDetailsSkeleton } from "./skeleton";

// The same frame as the page, so nothing jumps when it arrives.
export default function Loading() {
  return (
    <>
      <PageHeader title={messages.account.title} />
      <AppShellBody className="grid max-w-tablet content-start gap-6">
        <AccountDetailsSkeleton />
      </AppShellBody>
    </>
  );
}
