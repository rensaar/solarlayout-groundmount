"use client";

import Link from "next/link";
import { useClerk, useUser } from "@clerk/nextjs";
import {
  AccountMenu as Menu,
  Icon,
  MenuItem,
  MenuSeparator,
} from "@rensaar/ui";
import { LogOut, Settings, ShieldCheck } from "lucide-react";
import { fill } from "@/application/projects/view";
import { messages } from "@/lib/messages";
import { ADMIN_HOME } from "@/lib/routes";

const n = messages.nav;

/**
 * The signed-in person's avatar menu, at the right end of every app header:
 * Clerk's account window, the admin console for staff, and sign out. Name,
 * email and picture come from Clerk; whether the person is staff comes from
 * the backend, on the server (AccountControl).
 */
export function AccountMenu({
  staff,
  pending = false,
}: {
  staff: boolean;
  /** While the server has yet to say whether the person is staff. */
  pending?: boolean;
}) {
  const { isLoaded, user } = useUser();
  const { openUserProfile, signOut } = useClerk();
  const name = user?.fullName ?? user?.primaryEmailAddress?.emailAddress;
  return (
    <Menu
      label={name ? fill(n.accountOf, { name }) : n.account}
      name={user?.fullName}
      detail={user?.primaryEmailAddress?.emailAddress}
      src={user?.hasImage ? user.imageUrl : undefined}
      loading={pending || !isLoaded}
      loadingLabel={n.accountLoading}
    >
      <MenuItem onSelect={() => openUserProfile()}>
        <Icon icon={Settings} size="iconButton" />
        {n.manageAccount}
      </MenuItem>
      {staff ? (
        <MenuItem asChild>
          <Link href={ADMIN_HOME}>
            <Icon icon={ShieldCheck} size="iconButton" />
            {n.adminConsole}
          </Link>
        </MenuItem>
      ) : null}
      <MenuSeparator />
      <MenuItem onSelect={() => void signOut({ redirectUrl: "/" })}>
        <Icon icon={LogOut} size="iconButton" />
        {n.signOut}
      </MenuItem>
    </Menu>
  );
}
