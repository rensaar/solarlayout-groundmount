import { AppShell } from "@rensaar/ui";
import { AccountControl } from "@/components/account-control";
import { AppSidebar } from "@/components/app-sidebar";
import { messages } from "@/lib/messages";

// The signed-in app, in the App shell: the sidebar on desktop, the rail on
// tablet, a sheet behind the menu button on mobile; the account menu at the
// right end of every header. proxy.ts keeps signed-out people out.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <AppShell
      sidebar={<AppSidebar />}
      account={<AccountControl />}
      navLabel={messages.nav.main}
      skipLinkLabel={messages.nav.skipToContent}
    >
      {children}
    </AppShell>
  );
}
