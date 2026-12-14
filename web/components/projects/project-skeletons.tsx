import { Skeleton } from "@rensaar/ui";

/** The outline of the project list while it loads. */
export function ProjectListSkeleton() {
  return (
    <div className="grid gap-4" aria-busy="true">
      {[0, 1, 2, 3, 4].map((row) => (
        <Skeleton key={row} variant="text" className="w-full" />
      ))}
    </div>
  );
}

/** The outline of the project form while it loads. */
export function ProjectFormSkeleton() {
  return (
    <div className="grid max-w-tablet gap-6" aria-busy="true">
      <Skeleton variant="text" className="w-1/3" />
      <Skeleton variant="text" className="w-full" />
      <Skeleton variant="text" className="w-1/3" />
      <Skeleton variant="text" className="w-full" />
    </div>
  );
}
