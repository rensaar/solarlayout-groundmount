import type { Plural } from "../../lib/words";
import type { ShapeDetailsWords } from "../shape-details/words";
import type { RecordHeadWords, SiteRecordWords } from "../site-summary/words";

/** The part of the app's catalog that Edit site shows. */
export interface EditSiteWords {
  edit: {
    title: string;
    from: string;
    fromShort: string;
    back: string;
    all: string;
    removed: string;
    onSite: string;
    /** The button's name beside an obstacle: "Remove Pond". */
    removeOne: string;
    bringBack: string;
    bringBackOne: string;
    remove: string;
    unsaved: Plural & { none: string };
    save: string;
    discard: string;
  };
  review: { more: string };
  wizard: { undo: string; redo: string; working: string };
  details: ShapeDetailsWords["details"] & RecordHeadWords["details"];
  shape: ShapeDetailsWords["shape"];
  fix: ShapeDetailsWords["fix"];
  map: ShapeDetailsWords["map"];
  site: RecordHeadWords["site"] & SiteRecordWords["site"];
}
