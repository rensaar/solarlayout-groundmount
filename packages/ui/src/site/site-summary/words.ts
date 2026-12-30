import type { Plural } from "../../lib/words";
import type { BuildableAreaWords } from "../buildable-area";
import type { VoltageWords } from "../shape-details/words";
import type { ObstacleType } from "../site-map";

/** The part of the app's catalog that a record's facts show. */
export interface SiteRecordWords {
  site: {
    record: {
      area: string;
      perimeter: string;
      holes: string;
      none: string;
      overlaps: string;
      type: string;
      length: string;
      height: string;
      /** Under a height that nobody gave. */
      heightNotGiven: string;
      canopyWidth: string;
      width: string;
      voltage: string;
      notKnown: string;
      /** Not known, with the one that is assumed: {value}. */
      assumed: string;
      setback: string;
      /** For a plot with its own: what the site has, {value}. */
      setbackOfSite: string;
      /** For an obstacle drawn as a line: that it is on both sides, of the line or of its width. */
      eachSide: Record<"line" | "width", string>;
      current: string;
    };
  };
  shape: { type: Record<ObstacleType, string> };
  details: {
    head: { separator: string };
    currents: { AC: string; DC: string };
  };
}

/** The part of the app's catalog that the head of a record shows. */
export interface RecordHeadWords {
  site: { show: { label: string } };
  details: {
    plot: string;
    obstacle: string;
    head: { separator: string };
    kind: { area: string; line: string; point: string };
  };
}

/** The part of the app's catalog that the site's summary shows. */
export interface SiteSummaryWords extends SiteRecordWords {
  site: SiteRecordWords["site"] & {
    section: { site: string; plots: string; obstacles: string };
    area: { text: string; note: string };
    outerEdge: string;
    plotSetback: string;
    plots: string;
    obstacles: string;
    preview: BuildableAreaWords["site"]["preview"];
    plot: { perimeter: string; holes: Plural; overlaps: string };
    obstacle: {
      height: string;
      heightNotGiven: string;
      /** The name of a group: "Transmission lines". */
      types: Record<ObstacleType, string>;
    };
    show: { text: string; label: string };
    selectObstacle: string;
    all: string;
    editFacts: string;
    remove: string;
  };
  details: SiteRecordWords["details"] & RecordHeadWords["details"];
  fix: VoltageWords;
}
