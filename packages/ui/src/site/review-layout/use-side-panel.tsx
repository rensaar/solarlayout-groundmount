"use client";

import { useState } from "react";
import { List } from "lucide-react";
import { Button, Icon } from "@rensaar/ui";
import type { MapFold } from "../site-map";
import type { ReviewSize } from "./use-review-size";

/**
 * The panel of a map page on a phone on its side. The map has the whole page
 * until the person opens the panel, or [showing] names something new for the
 * panel to show. While something [isOnMap], such as a drawing, the map has the
 * room again. In the other arrangements the panel is always there.
 */
export function useSidePanel({
  size,
  label,
  showing,
  isOnMap = false,
}: {
  size: ReviewSize;
  /** On the button: what the panel has. */
  label: string;
  showing?: string;
  isOnMap?: boolean;
}): { isClosed: boolean; fold: MapFold | undefined } {
  const [open, setOpen] = useState(showing !== undefined);
  const [openOverMap, setOpenOverMap] = useState(false);
  const [before, setBefore] = useState({ showing, isOnMap });
  if (before.showing !== showing || before.isOnMap !== isOnMap) {
    setBefore({ showing, isOnMap });
    if (before.showing !== showing && showing !== undefined) setOpen(true);
    if (before.isOnMap !== isOnMap) setOpenOverMap(false);
  }
  if (size !== "side") return { isClosed: false, fold: undefined };
  const isOpen = isOnMap ? openOverMap : open;
  return {
    isClosed: !isOpen,
    fold: {
      isOpen,
      button: (
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={isOpen}
          className="glass-chrome"
          onClick={() => {
            (isOnMap ? setOpenOverMap : setOpen)(!isOpen);
          }}
        >
          <Icon icon={List} />
          {label}
        </Button>
      ),
    },
  };
}
