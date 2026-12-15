import type { Crumb } from "@/components/page";
import type { EquipmentKind } from "@/domain/equipment";
import { messages } from "@/lib/messages";
import { ADMIN_HOME, catalogRoutes, type Scope } from "@/lib/routes";

/** The levels above a catalog's page: the console for staff, then the list. */
export function catalogTrail(scope: Scope, below?: EquipmentKind): Crumb[] {
  const list = below
    ? [
        {
          label: messages.equipment.kinds[below].title,
          href: catalogRoutes[scope].list(below),
        },
      ]
    : [];
  return scope === "admin"
    ? [{ label: messages.admin.title, href: ADMIN_HOME }, ...list]
    : list;
}
