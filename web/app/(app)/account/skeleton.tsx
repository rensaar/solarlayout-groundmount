import { Skeleton } from "@rensaar/ui";

/** The outline of the account details while they load. */
export function AccountDetailsSkeleton() {
  return (
    <div className="grid gap-4" aria-busy="true">
      <Skeleton variant="text" className="w-1/3" />
      <Skeleton variant="text" className="w-1/2" />
      <Skeleton variant="text" className="w-1/3" />
      <Skeleton variant="text" className="w-1/2" />
    </div>
  );
}
