import type { ReactNode } from "react";
import { AppShellHeader, AppShellTitle } from "@rensaar/ui";
import { messages } from "@/lib/messages";

/** The shell header every app page uses: its h1 and, optionally, 1 action. */
export function PageHeader({
  title,
  action,
}: {
  title: ReactNode;
  action?: ReactNode;
}) {
  return (
    <AppShellHeader menuLabel={messages.nav.menu}>
      <AppShellTitle>{title}</AppShellTitle>
      {action}
    </AppShellHeader>
  );
}
