import { ChevronDown, Spline } from "lucide-react";
import {
  BulkBar,
  BulkBarAction,
  Icon,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from "@rensaar/ui";
import { formatCount } from "../../lib/count";
import type { ShapeUse, SiteShape } from "../site-map";
import type { ShapeListWords } from "./words";

export interface ShapeBulkBarProps {
  words: ShapeListWords;
  /** The selected shapes. */
  shapes: readonly SiteShape[];
  onMark: (use: ShapeUse) => void;
  /**
   * Joins the points into a plot, in the file's order. Offered in place of
   * Mark as while enough shapes are selected and each is `joinable`.
   */
  onJoin?: () => void;
  /** The fewest points that can be joined. Without it, joining is not offered. */
  fewestPointsToJoin?: number;
  onClear: () => void;
}

/** What to do with the selected shapes, at the foot of the list. */
export function ShapeBulkBar({
  words,
  shapes,
  onMark,
  onJoin,
  fewestPointsToJoin = Infinity,
  onClear,
}: ShapeBulkBarProps) {
  const { bulk } = words.list;
  const count = shapes.length;
  const joins =
    onJoin !== undefined &&
    count >= fewestPointsToJoin &&
    shapes.every((shape) => shape.joinable);
  const counted = joins ? bulk.points : bulk.selected;
  const [before, after] = (count === 1 ? counted.one : counted.many).split("#");
  return (
    <BulkBar
      aria-label={bulk.label}
      count={count}
      countLabel={
        <>
          {before}
          <strong className="font-semibold">{formatCount(count)}</strong>
          {after}
        </>
      }
      onClear={onClear}
      clearLabel={bulk.clear}
      className="static w-full justify-start *:last:ml-auto"
    >
      {joins ? (
        <BulkBarAction onClick={onJoin}>
          <Icon icon={Spline} />
          {bulk.join}
        </BulkBarAction>
      ) : (
        <Menu>
          <MenuTrigger asChild>
            <BulkBarAction disabled={count === 0}>
              {bulk.markAs}
              <Icon icon={ChevronDown} size="sm" />
            </BulkBarAction>
          </MenuTrigger>
          <MenuContent align="start">
            <MenuItem
              shortcut="P"
              onSelect={() => {
                onMark("plot");
              }}
            >
              {words.details.plot}
            </MenuItem>
            <MenuItem
              shortcut="O"
              onSelect={() => {
                onMark("obstacle");
              }}
            >
              {words.details.obstacle}
            </MenuItem>
            <MenuItem
              shortcut="L"
              onSelect={() => {
                onMark("left-out");
              }}
            >
              {words.details.leaveOut}
            </MenuItem>
          </MenuContent>
        </Menu>
      )}
    </BulkBar>
  );
}
