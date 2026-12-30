import type { ReactNode } from "react";
import { Card, CardBody, CardHeader, FormSection, Skeleton } from "@rensaar/ui";
import { messages } from "@/lib/messages";

// Each skeleton has the shape of what it stands for, so nothing jumps.

const rows = (count: number) => Array.from({ length: count }, (_, i) => i);

/** Marks a part of the page that is loading, and says so once. */
export function LoadingRegion({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={messages.states.loading}
      className={className}
    >
      {children}
    </div>
  );
}

/** A table, or on phones a record list. */
export function ListSkeleton() {
  return (
    <LoadingRegion>
      <Card>
        {rows(5).map((row) => (
          <div
            key={row}
            className="flex items-center justify-between gap-4 px-4 py-3 not-last:border-b not-last:border-default"
          >
            <Skeleton variant="text" className="w-1/3" />
            <Skeleton variant="text" className="w-1/6" />
          </div>
        ))}
      </Card>
    </LoadingRegion>
  );
}

/** A card of labels and values. */
export function DetailsSkeleton({ count }: { count: number }) {
  return (
    <LoadingRegion>
      <Card>
        <CardHeader>
          <Skeleton variant="text" className="w-1/4" />
        </CardHeader>
        <CardBody className="grid gap-5">
          {rows(count).map((row) => (
            <div key={row} className="grid grid-cols-2 gap-4">
              <Skeleton variant="text" className="w-1/2" />
              <Skeleton variant="text" className="w-3/4" />
            </div>
          ))}
        </CardBody>
      </Card>
    </LoadingRegion>
  );
}

/** A form's fields, 1 under the other. */
export function FieldsSkeleton({ count }: { count: number }) {
  return (
    <div className="grid gap-4">
      {rows(count).map((row) => (
        <div key={row} className="grid gap-2">
          <Skeleton variant="text" className="w-1/4" />
          <Skeleton className="h-control-md" />
        </div>
      ))}
    </div>
  );
}

/** A page's sections: for each, its heading and a card of fields. */
export function SectionsSkeleton({ fields }: { fields: readonly number[] }) {
  return (
    <LoadingRegion>
      {fields.map((count, i) => (
        <FormSection
          key={i}
          card
          title={<Skeleton variant="text" className="w-1/3" />}
          description={<Skeleton variant="text" className="w-2/3" />}
        >
          <FieldsSkeleton count={count} />
        </FormSection>
      ))}
    </LoadingRegion>
  );
}

/** Clerk's sign-in or sign-up form. */
export function AuthFormSkeleton() {
  return (
    <LoadingRegion className="grid gap-5">
      <Skeleton variant="text" className="w-1/2" />
      <FieldsSkeleton count={1} />
      <Skeleton className="h-control-lg" />
    </LoadingRegion>
  );
}
