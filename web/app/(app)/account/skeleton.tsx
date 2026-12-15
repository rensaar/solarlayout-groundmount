import { DetailsSkeleton } from "@/components/skeletons";

/** The outline of the account's 2 cards while they load. */
export function AccountDetailsSkeleton() {
  return (
    <div className="grid max-w-prose gap-6">
      <DetailsSkeleton count={3} />
      <DetailsSkeleton count={3} />
    </div>
  );
}
