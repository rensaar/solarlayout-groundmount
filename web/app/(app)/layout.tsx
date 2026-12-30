import { AppShell, ToastProvider, ToastViewport } from "@rensaar/ui";
import { AccountControl } from "@/components/account-control";
import { AppSidebar } from "@/components/app-sidebar";
import { Leaving } from "@/components/leaving";
import { NotDone } from "@/components/not-done";
import { Notices } from "@/components/notices";
import { messages } from "@/lib/messages";

// The signed-in app, in the App shell: the sidebar on desktop, a sheet behind
// the menu button below it, and the account menu at the right end of every
// bar. proxy.ts keeps signed-out people out.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <ToastProvider>
      <Leaving>
        <AppShell
          sidebar={<AppSidebar />}
          account={<AccountControl />}
          navLabel={messages.nav.main}
          closeLabel={messages.nav.closeMenu}
          skipLinkLabel={messages.nav.skipToContent}
        >
          {children}
        </AppShell>
      </Leaving>
      <NotDone typed="kept" />
      <Notices />
      <ToastViewport />
    </ToastProvider>
  );
}
