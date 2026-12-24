"use client";

import { type ComponentPropsWithRef, useRef, useState } from "react";
import { LocateFixed, Minus, Plus, Scan } from "lucide-react";
import { space } from "@rensaar/tokens";
import {
  cn,
  Icon,
  Menu,
  MenuContent,
  MenuItem,
  MenuLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
  ToolButton,
  ToolHint,
  TooltipProvider,
} from "@rensaar/ui";
import { fill } from "../lib/words";
import type { MapBaseWords } from "./words";

const menuOffset =
  Number.parseFloat(space["space-1"]) + Number.parseFloat(space["space-2"]);

const SCALES = [500, 1_000, 2_500, 5_000, 10_000, 25_000];
const figure = new Intl.NumberFormat("en-IN");
const ratio = (scale: number) => `1 : ${figure.format(scale)}`;

/** The nearest of 1, 2.5 and 5 times a power of ten: 500, 1,000, 2,500. */
function roundScale(scale: number): number {
  const power = 10 ** Math.floor(Math.log10(scale));
  const off = (n: number) => Math.abs(Math.log(n / scale));
  return [1, 2.5, 5, 10]
    .map((n) => n * power)
    .reduce((best, n) => (off(n) < off(best) ? n : best));
}

export interface MapZoomProps extends Omit<
  ComponentPropsWithRef<"div">,
  "children"
> {
  words: Pick<MapBaseWords, "zoom" | "scale">;
  /** The scale now, as the number after "1 :". It reads as the nearest round one. */
  scale: number;
  /** Called with a scale from the menu. */
  onScaleChange: (scale: number) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  /** Show everything. */
  onFit: () => void;
  /** Show what is selected. Leave it out when nothing is. */
  onFitSelection?: () => void;
  atMin?: boolean;
  atMax?: boolean;
  /** A column of buttons, for a narrow map. */
  compact?: boolean;
  /** With `compact`, only the button that shows everything. Pinching and the keys still zoom. */
  fitOnly?: boolean;
}

/** Shows everything. */
export function FitButton({
  label,
  side,
  onFit,
}: {
  label: string;
  side: "left" | "top";
  onFit: () => void;
}) {
  return (
    <ToolHint label={label} shortcut="F" side={side}>
      <ToolButton icon={Scan} label={label} shortcut="F" onClick={onFit} />
    </ToolHint>
  );
}

/** Zoom on a map: the level is a scale, and the keys are the map's own. */
export function MapZoom({
  words: { zoom: words, scale: scaleLabel },
  scale,
  onScaleChange,
  onZoomIn,
  onZoomOut,
  onFit,
  onFitSelection,
  atMin = false,
  atMax = false,
  compact = false,
  fitOnly = false,
  className,
  ...props
}: MapZoomProps) {
  const level = useRef<HTMLButtonElement>(null);
  // The menu hangs from the level but lines up with the whole group.
  const [inset, setInset] = useState(0);
  const side = compact ? "left" : "top";
  const now = roundScale(scale);
  const zoomOut = (
    <ToolHint label={words.out} shortcut="−" side={side}>
      <ToolButton
        icon={Minus}
        label={words.out}
        shortcut="−"
        disabled={atMin}
        onClick={onZoomOut}
      />
    </ToolHint>
  );
  const zoomIn = (
    <ToolHint label={words.in} shortcut="+" side={side}>
      <ToolButton
        icon={Plus}
        label={words.in}
        shortcut="+"
        disabled={atMax}
        onClick={onZoomIn}
      />
    </ToolHint>
  );
  return (
    <TooltipProvider>
      <div
        role="group"
        aria-label={words.label}
        className={cn(
          "inline-flex items-center gap-0.5 rounded-md p-1 font-sans glass-chrome",
          compact && "flex-col",
          className,
        )}
        {...props}
      >
        {compact && fitOnly ? null : compact ? (
          <>
            {zoomIn}
            {zoomOut}
          </>
        ) : (
          <>
            {zoomOut}
            <Menu
              onOpenChange={(open) => {
                const group = level.current?.parentElement;
                if (!open || !group || !level.current) return;
                setInset(
                  level.current.getBoundingClientRect().right -
                    group.getBoundingClientRect().right,
                );
              }}
            >
              <MenuTrigger asChild>
                <button
                  ref={level}
                  type="button"
                  aria-label={fill(scaleLabel, { scale: ratio(now) })}
                  className="h-control-md min-w-control-2xl cursor-pointer rounded-sm px-2 text-sm font-medium text-strong tabular-nums transition-control hover:bg-state-hover active:bg-state-pressed pointer-coarse:h-touch"
                >
                  {ratio(now)}
                </button>
              </MenuTrigger>
              <MenuContent
                side="top"
                align="end"
                alignOffset={inset}
                sideOffset={menuOffset}
                aria-label={words.scale}
              >
                <MenuLabel>{words.scale}</MenuLabel>
                <MenuRadioGroup
                  value={String(now)}
                  onValueChange={(next) => {
                    onScaleChange(Number(next));
                  }}
                >
                  {SCALES.map((n) => (
                    <MenuRadioItem
                      key={n}
                      value={String(n)}
                      checkAt="end"
                      className="tabular-nums"
                    >
                      {ratio(n)}
                    </MenuRadioItem>
                  ))}
                </MenuRadioGroup>
                <MenuSeparator />
                <MenuItem shortcut="F" onSelect={onFit}>
                  <Icon icon={Scan} />
                  {words.fit}
                </MenuItem>
                <MenuItem
                  shortcut="Z"
                  disabled={!onFitSelection}
                  onSelect={onFitSelection}
                >
                  <Icon icon={LocateFixed} />
                  {words.selection}
                </MenuItem>
              </MenuContent>
            </Menu>
            {zoomIn}
            <span
              role="separator"
              aria-orientation="vertical"
              className="mx-1 h-icon-lg w-px shrink-0 bg-rule"
            />
          </>
        )}
        <FitButton label={words.fit} side={side} onFit={onFit} />
      </div>
    </TooltipProvider>
  );
}
