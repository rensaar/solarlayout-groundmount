"use client";

import { createContext, type ReactNode } from "react";

/**
 * How a map page arranges its map on a phone on its side, where the map has
 * little height: Map layers and Fit the site are together at the top right, and
 * people zoom by pinching.
 */
export interface MapFold {
  /** The panel is beside the map. Without it the legend, the north arrow and the scale are folded too. */
  isOpen: boolean;
  /** Opens and closes the panel, at the map's bottom left. Absent where the panel is always there. */
  button?: ReactNode;
}

/** Undefined where the map has all of its controls. */
export const MapFoldContext = createContext<MapFold | undefined>(undefined);
