import { EQUIPMENT_KINDS } from "@/domain/equipment";

// The 2 kinds are known at build time, so each kind's pages prerender their
// frame with its title; a page answers 404 for any other segment.
export function generateStaticParams() {
  return EQUIPMENT_KINDS.map((kind) => ({ kind }));
}

export default function AdminKindLayout({
  children,
}: LayoutProps<"/admin/equipment/[kind]">) {
  return children;
}
