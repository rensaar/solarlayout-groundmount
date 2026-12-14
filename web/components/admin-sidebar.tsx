"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import type { Route } from "next";
import {
  Sidebar,
  SidebarBrand,
  SidebarFooter,
  SidebarGroup,
  SidebarLink,
} from "@rensaar/ui";
import {
  ArrowLeft,
  Cpu,
  ShieldCheck,
  SolarPanel,
  type LucideIcon,
} from "lucide-react";
import { messages } from "@/lib/messages";
import { ADMIN_HOME, catalogRoutes } from "@/lib/routes";

interface Section {
  href: Route;
  label: string;
  icon: LucideIcon;
}

const routes = catalogRoutes.admin;
const home: Section = {
  href: ADMIN_HOME,
  label: messages.admin.nav,
  icon: ShieldCheck,
};
const catalog: Section[] = [
  {
    href: routes.list("pv-modules"),
    label: messages.nav.pvModules,
    icon: SolarPanel,
  },
  { href: routes.list("inverters"), label: messages.nav.inverters, icon: Cpu },
];

function Links({ path }: { path: string | null }) {
  const link = (s: Section, current: boolean) => (
    <SidebarLink key={s.href} asChild icon={s.icon} current={current}>
      <Link href={s.href}>{s.label}</Link>
    </SidebarLink>
  );
  return (
    <>
      <SidebarGroup>{link(home, path === home.href)}</SidebarGroup>
      <SidebarGroup label={messages.admin.catalogs}>
        {catalog.map((s) => link(s, path !== null && path.startsWith(s.href)))}
      </SidebarGroup>
    </>
  );
}

function CurrentLinks() {
  return <Links path={usePathname()} />;
}

/**
 * The staff admin console's sections, in its own route group (ADR 013),
 * and the way back to the app. As in the app's sidebar, the current marker
 * streams in so the shell stays prerendered.
 */
export function AdminSidebar() {
  return (
    <Sidebar>
      <SidebarBrand name={messages.app.name} asChild>
        <Link href={ADMIN_HOME} />
      </SidebarBrand>
      <Suspense fallback={<Links path={null} />}>
        <CurrentLinks />
      </Suspense>
      <SidebarFooter>
        <SidebarLink asChild icon={ArrowLeft}>
          <Link href="/projects">{messages.admin.backToApp}</Link>
        </SidebarLink>
      </SidebarFooter>
    </Sidebar>
  );
}
