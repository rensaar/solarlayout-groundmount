// The signed-in caller, as the backend reports them (contracts/tenancy.yaml).
// Types only: the backend decides roles and permissions (web/CLAUDE.md).
export type TenantRole = "admin" | "member" | "viewer";

export interface Me {
  user: { id: string; email: string; name?: string };
  tenant: { id: string; name: string };
  role: TenantRole;
  permissions: string[];
  staff: boolean;
}
