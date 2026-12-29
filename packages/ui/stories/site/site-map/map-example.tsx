import { useState } from "react";
import { SiteMap, type SiteMapProps } from "../../../src/site/site-map";

/** A map that keeps its own selection, as an app would. */
export const Example = ({ selectedIds: start, ...props }: SiteMapProps) => {
  const [selectedIds, setSelectedIds] = useState<readonly string[]>(start);
  return (
    <SiteMap
      {...props}
      selectedIds={selectedIds}
      onSelectedIdsChange={setSelectedIds}
    />
  );
};
