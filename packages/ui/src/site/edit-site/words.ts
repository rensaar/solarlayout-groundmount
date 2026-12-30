import type { Plural } from "../../lib/words";
import type { DrawingForm } from "../../map-base";
import type { ObstacleType } from "../site-map";
import type { ShapeDetailsWords } from "../shape-details/words";
import type { BuildableAreaWords } from "../buildable-area";
import type { SolvedOverlapWords } from "../solved-overlaps";
import type { SiteGroup } from "./groups";
import type { RecordHeadWords, SiteRecordWords } from "../site-summary/words";

/** The part of the app's catalog that Edit site shows. */
export interface EditSiteWords extends SolvedOverlapWords {
  edit: {
    title: string;
    from: string;
    back: string;
    all: string;
    cancel: string;
    /** Adding an obstacle by hand. */
    add: {
      start: string;
      /** The question over the types: "What is it?" */
      choose: string;
      /** What some types are, for those who wonder: "Such as a pond". */
      example: Partial<Record<ObstacleType, string>>;
      /** The heading while it is drawn: "Add a tree". */
      title: Record<ObstacleType, string>;
      /** What a type with more than 1 form is drawn as. */
      drawAs: string;
      kinds: Record<DrawingForm, string>;
      /** What a form means for a type: an area is a group of trees. */
      meaning: Partial<
        Record<ObstacleType, Partial<Record<DrawingForm, string>>>
      >;
      /** How each form is drawn. */
      how: Record<DrawingForm, string>;
    };
    /** Changing the shape of an obstacle that was added by hand: a point is moved, and a line or an area is drawn again. */
    draw: { noun: Record<ObstacleType, string> };
    redraw: { move: string; again: string };
    /** The heading over the list. */
    site: string;
    groups: Record<SiteGroup, string>;
    removed: string;
    /** For an obstacle that has no size: "10 m high". */
    height: string;
    /** In place of a height that nobody gave. */
    heightNotGiven: string;
    /** The button's name beside an obstacle: "Remove Pond". */
    removeOne: string;
    bringBack: string;
    bringBackOne: string;
    save: string;
    discard: string;
  };
  review: { more: string };
  wizard: SolvedOverlapWords["wizard"] & {
    undo: string;
    redo: string;
    working: string;
    /** What the list says of a setback that the API asks to check. */
    obstacles: { missing: { setback: string } };
    overlap: { solve: string; with: string; withMany: Plural };
  };
  details: ShapeDetailsWords["details"] &
    RecordHeadWords["details"] & {
      /** Where an obstacle came from. */
      byHand: string;
      fromFile: string;
    };
  shape: ShapeDetailsWords["shape"];
  fix: ShapeDetailsWords["fix"];
  map: ShapeDetailsWords["map"];
  site: RecordHeadWords["site"] &
    SiteRecordWords["site"] &
    BuildableAreaWords["site"];
  summary: { count: { plot: Plural; obstacle: Plural } };
}
