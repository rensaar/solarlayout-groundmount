import type { Route } from "next";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import {
  AppShellBody,
  AppShellHeader,
  BrandMark,
  Breadcrumb,
  BreadcrumbLink,
  BreadcrumbPage,
  Icon,
  PageHeader,
  SystemPage,
  type SystemPageProps,
} from "@rensaar/ui";
import { messages } from "@/lib/messages";
import { Link } from "./leaving";

/** A level above the page, in the bar's breadcrumb. */
export interface Crumb {
  label: string;
  href: Route;
}

interface Place {
  /** The page's name: its h1, and the breadcrumb's last level. */
  title: string;
  /** The levels above a nested page, the top one first. */
  trail?: readonly Crumb[];
}

/**
 * The bar of every app page: where the page sits, and the account menu that
 * the App shell adds. As the design system's Topbar card asks, it holds no
 * action. On a phone the page's own h1 says where you are.
 */
function PageBar({ title, trail = [] }: Place) {
  return (
    <AppShellHeader menuLabel={messages.nav.menu}>
      <BrandMark className="desktop:hidden" />
      <Breadcrumb
        label={messages.nav.breadcrumb}
        className="hidden tablet:block"
      >
        {trail.map((c) => (
          <BreadcrumbLink key={c.href} asChild>
            <Link href={c.href}>{c.label}</Link>
          </BreadcrumbLink>
        ))}
        <BreadcrumbPage>{title}</BreadcrumbPage>
      </Breadcrumb>
    </AppShellHeader>
  );
}

/** The frame of every app page: the bar, then the h1 with its actions. */
export function Page({
  title,
  trail,
  description,
  badge,
  actions,
  backOnPhone = false,
  children,
}: Place & {
  description?: string;
  /** The state of what the page shows, beside its h1. */
  badge?: ReactNode;
  /** The page's buttons, the primary one last. */
  actions?: ReactNode;
  /** On a phone, whose bar has no breadcrumb, link the level above. */
  backOnPhone?: boolean;
  children?: ReactNode;
}) {
  const above = backOnPhone ? trail?.at(-1) : undefined;
  return (
    <>
      <PageBar title={title} trail={trail} />
      <AppShellBody className="flex flex-col gap-6">
        <PageHeader
          title={title}
          description={description}
          badge={badge}
          actions={actions}
          breadcrumb={
            above ? (
              <Breadcrumb
                label={messages.nav.breadcrumb}
                className="tablet:hidden"
              >
                <BreadcrumbLink asChild>
                  <Link
                    href={above.href}
                    className="inline-flex items-center gap-1"
                  >
                    <Icon icon={ArrowLeft} size="sm" />
                    {above.label}
                  </Link>
                </BreadcrumbLink>
              </Breadcrumb>
            ) : undefined
          }
        />
        {children}
      </AppShellBody>
    </>
  );
}

/**
 * An app page that says why there is nothing else: not found, an error, no
 * access. The shell stays around it, so the person can go elsewhere.
 */
export function MessagePage({
  place,
  ...message
}: { place: Place } & SystemPageProps) {
  return (
    <>
      <PageBar {...place} />
      <AppShellBody className="grid">
        <SystemPage {...message} className="min-h-full" />
      </AppShellBody>
    </>
  );
}
