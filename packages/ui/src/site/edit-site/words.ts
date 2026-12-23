import type { Plural } from "../../lib/words";
import type { DrawingForm } from "../../map-base";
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
    /** Adding an obstacle by hand. */
    add: {
      start: string;
      another: string;
      choose: string;
      /** The heading over the type, once 1 was added. */
      next: string;
      /** The heading over what this edit added. */
      added: string;
      /** What a type with more than 1 form is drawn as. */
      drawAs: string;
      kinds: Record<DrawingForm, string>;
      /** What an added obstacle got: "10 m high, canopy 5 m wide". */
      facts: { height: string; canopyWidth: string; separator: string };
    };
    /** Changing the shape of an obstacle that was added by hand: a point is moved, and a line or an area is drawn again. */
    redraw: { move: string; again: string };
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
