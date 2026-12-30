import { AppShell } from "@rensaar/ui";
import { AccountControl } from "@/components/account-control";
import { AdminSidebar } from "@/components/admin-sidebar";
import { NotDone } from "@/components/not-done";
import { messages } from "@/lib/messages";

// The staff admin console, in its own route group so none of its code
// reaches the app's routes (ADR 013). proxy.ts shows it only to staff; the
// admin API checks the staff claim again on every request.
export default function AdminLayout({ children }: LayoutProps<"/">) {
  return (
    <AppShell
      sidebar={<AdminSidebar />}
      account={<AccountControl />}
      navLabel={messages.nav.main}
      closeLabel={messages.nav.closeMenu}
      skipLinkLabel={messages.nav.skipToContent}
    >
      {children}
      <NotDone typed="kept" />
    </AppShell>
  );
}
