import type { ReactNode } from "react";
import {
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  DescriptionDetails,
  DescriptionItem,
  DescriptionList,
  DescriptionTerm,
} from "@rensaar/ui";

export interface DetailsRow {
  label: string;
  value: ReactNode;
  /** A figure, in tabular numerals. */
  numeric?: boolean;
}

/** An object's details in a card: a title over its labels and values. */
export function DetailsCard({
  title,
  name = title,
  rows,
}: {
  title: string;
  /** The section's name for screen readers, when the title holds a value. */
  name?: string;
  rows: readonly DetailsRow[];
}) {
  return (
    <Card asChild>
      <section aria-label={name}>
        <CardHeader>
          <CardTitle level={2}>{title}</CardTitle>
        </CardHeader>
        <CardBody className="py-2">
          <DescriptionList>
            {rows.map((row) => (
              <DescriptionItem key={row.label}>
                <DescriptionTerm>{row.label}</DescriptionTerm>
                <DescriptionDetails numeric={row.numeric}>
                  {row.value}
                </DescriptionDetails>
              </DescriptionItem>
            ))}
          </DescriptionList>
        </CardBody>
      </section>
    </Card>
  );
}
