import { AppShell, ToastProvider, ToastViewport } from "@rensaar/ui";
import { AccountControl } from "@/components/account-control";
import { AppSidebar } from "@/components/app-sidebar";
import { Notices } from "@/components/notices";
import { messages } from "@/lib/messages";

// The signed-in app, in the App shell: the sidebar on desktop, a sheet behind
// the menu button below it, and the account menu at the right end of every
// bar. proxy.ts keeps signed-out people out.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <ToastProvider>
      <Notices>
        <AppShell
          sidebar={<AppSidebar />}
          account={<AccountControl />}
          navLabel={messages.nav.main}
          closeLabel={messages.nav.closeMenu}
          skipLinkLabel={messages.nav.skipToContent}
        >
          {children}
        </AppShell>
      </Notices>
      <ToastViewport />
    </ToastProvider>
  );
}
