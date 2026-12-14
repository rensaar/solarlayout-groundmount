import { Suspense } from "react";
import { getMe } from "@/server/tenancy";
import { AccountMenu } from "./account-menu";

async function Control() {
  // A failed read leaves the menu without the admin console rather than
  // breaking the shell: the page itself reports what the API answered.
  const staff = await getMe().then(
    (me) => me.staff,
    () => false,
  );
  return <AccountMenu staff={staff} />;
}

/**
 * The App shell's account slot. Whether the person is staff is request
 * data, read from the backend, so the menu streams in: until then, and until
 * Clerk loads the person, a round skeleton holds its place.
 */
export function AccountControl() {
  return (
    <Suspense fallback={<AccountMenu staff={false} pending />}>
      <Control />
    </Suspense>
  );
}
