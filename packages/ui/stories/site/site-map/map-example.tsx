import { useState } from "react";
import { SiteMap, type SiteMapProps } from "../../../src/site/site-map";

/** A map that keeps what is selected and which tool is on, as an app would. */
export const Example = ({
  selectedIds: start,
  onSelectedIdsChange,
  choosing,
  ...props
}: SiteMapProps) => {
  const [selectedIds, setSelectedIds] = useState<readonly string[]>(start);
  const [isOn, setOn] = useState(choosing?.isOn ?? false);
  return (
    <SiteMap
      {...props}
      choosing={
        choosing && {
          ...choosing,
          isOn,
          onChange: (next) => {
            setOn(next);
            choosing.onChange(next);
          },
        }
      }
      selectedIds={selectedIds}
      onSelectedIdsChange={(ids, also) => {
        setSelectedIds(ids);
        onSelectedIdsChange?.(ids, also);
      }}
    />
  );
};
