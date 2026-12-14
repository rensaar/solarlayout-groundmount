import { AppShell } from "@rensaar/ui";
import { AppSidebar } from "@/components/app-sidebar";
import { messages } from "@/lib/messages";

// The signed-in app, in the App shell: the sidebar on desktop, the rail on
// tablet, a sheet behind the menu button on mobile. proxy.ts keeps
// signed-out people out.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <AppShell
      sidebar={<AppSidebar />}
      navLabel={messages.nav.main}
      skipLinkLabel={messages.nav.skipToContent}
    >
      {children}
    </AppShell>
  );
}
