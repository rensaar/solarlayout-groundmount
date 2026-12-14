"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import type { Route } from "next";
import { UserButton } from "@clerk/nextjs";
import {
  Sidebar,
  SidebarBrand,
  SidebarFooter,
  SidebarGroup,
  SidebarLink,
} from "@rensaar/ui";
import {
  CircleUser,
  Cpu,
  FolderOpen,
  SolarPanel,
  type LucideIcon,
} from "lucide-react";
import { messages } from "@/lib/messages";
import { kindPath } from "@/lib/routes";

interface Section {
  href: Route;
  label: string;
  icon: LucideIcon;
}

// The app's sections.
const sections: Section[] = [
  { href: "/projects", label: messages.nav.projects, icon: FolderOpen },
  {
    href: kindPath("pv-modules"),
    label: messages.nav.pvModules,
    icon: SolarPanel,
  },
  { href: kindPath("inverters"), label: messages.nav.inverters, icon: Cpu },
  { href: "/account", label: messages.nav.account, icon: CircleUser },
];

function Links({ path }: { path: string | null }) {
  return sections.map((s) => (
    <SidebarLink
      key={s.href}
      asChild
      icon={s.icon}
      current={path !== null && path.startsWith(s.href)}
    >
      <Link href={s.href}>{s.label}</Link>
    </SidebarLink>
  ));
}

function CurrentLinks() {
  return <Links path={usePathname()} />;
}

/**
 * As in the reference app: the links render first without a current item,
 * and the marker streams in, so the shell stays prerendered.
 */
export function AppSidebar() {
  return (
    <Sidebar>
      <SidebarBrand name={messages.app.name} asChild>
        <Link href="/projects" />
      </SidebarBrand>
      <SidebarGroup>
        <Suspense fallback={<Links path={null} />}>
          <CurrentLinks />
        </Suspense>
      </SidebarGroup>
      <SidebarFooter>
        {/* Clerk's account menu: profile, security and sign out, themed in lib/clerk.ts. */}
        <UserButton showName />
      </SidebarFooter>
    </Sidebar>
  );
}
