import {
  DescriptionDetails,
  DescriptionItem,
  DescriptionList,
  DescriptionTerm,
} from "@rensaar/ui";
import type { SiteShape } from "../site-map";
import { recordOf } from "./record";
import type { SiteRecordWords } from "./words";

/** A plot's or an obstacle's facts, to read. */
export function RecordFacts({
  shape,
  words,
}: {
  shape: SiteShape;
  words: SiteRecordWords;
}) {
  return (
    <DescriptionList size="sm">
      {recordOf(shape, words).map(({ term, values, numeric }) => (
        <DescriptionItem key={term}>
          <DescriptionTerm>{term}</DescriptionTerm>
          <DescriptionDetails numeric={numeric}>
            {values.map((value, i) => (
              <span key={i} className="block">
                {value}
              </span>
            ))}
          </DescriptionDetails>
        </DescriptionItem>
      ))}
    </DescriptionList>
  );
}
