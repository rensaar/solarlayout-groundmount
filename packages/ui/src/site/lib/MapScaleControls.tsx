"use client";

import {
  type ComponentPropsWithRef,
  type ReactNode,
  useRef,
  useState,
} from "react";
import { LocateFixed, Minus, Plus, Scan } from "lucide-react";
import { space } from "@rensaar/tokens";
import { cn } from "@rensaar/ui";
import type { MapWords } from "../map/words.ts";
import { useMergedRefs } from "./refs.ts";
import { Icon } from "@rensaar/ui";
import { ToolButton } from "./ToolButton.tsx";
import { ToolHint } from "./ToolHint.tsx";
import { TooltipProvider } from "@rensaar/ui";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "@rensaar/ui";

const menuOffset =
  Number.parseFloat(space["space-1"]) + Number.parseFloat(space["space-2"]);

type ZoomWords = MapWords["map"]["zoom"];

interface ZoomGroupProps extends Omit<
  ComponentPropsWithRef<"div">,
  "children"
> {
  words: ZoomWords;
  /** The level as it reads on the button: "100%", "1 : 2,500". */
  level: string;
  /** The button's name. */
  levelLabel: string;
  menuLabel: string;
  /** The menu's items. */
  menu: ReactNode;
  fitLabel: string;
  fitShortcut: string;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
  atMin: boolean;
  atMax: boolean;
  compact?: boolean;
}

/** The buttons both kinds of zoom share. What the level means is theirs. */
function ZoomGroup({
  words,
  level: text,
  levelLabel,
  menuLabel,
  menu,
  fitLabel,
  fitShortcut,
  onZoomIn,
  onZoomOut,
  onFit,
  atMin,
  atMax,
  compact,
  className,
  ref,
  "aria-label": label = words.label,
  ...props
}: ZoomGroupProps) {
  const group = useRef<HTMLDivElement>(null);
  const mergedRef = useMergedRefs(group, ref);
  const level = useRef<HTMLButtonElement>(null);
  // The menu hangs from the level but lines up with the whole group.
  const [inset, setInset] = useState(0);
  const phone = compact;
  const side = phone ? "left" : "top";
  const zoomOut = (
    <ToolHint label={words.out} shortcut="−" side={side}>
      <ToolButton
        icon={Minus}
        label={words.out}
        shortcut="−"
        aria-disabled={atMin ? true : undefined}
        onClick={() => {
          if (!atMin) onZoomOut();
        }}
      />
    </ToolHint>
  );
  const zoomIn = (
    <ToolHint label={words.in} shortcut="+" side={side}>
      <ToolButton
        icon={Plus}
        label={words.in}
        shortcut="+"
        aria-disabled={atMax ? true : undefined}
        onClick={() => {
          if (!atMax) onZoomIn();
        }}
      />
    </ToolHint>
  );
  return (
    <TooltipProvider>
      <div
        ref={mergedRef}
        role="group"
        aria-label={label}
        className={cn(
          "inline-flex items-center gap-0.5 rounded-md p-1 font-sans glass-chrome",
          phone && "flex-col",
          className,
        )}
        {...props}
      >
        {phone ? (
          <>
            {zoomIn}
            {zoomOut}
          </>
        ) : (
          <>
            {zoomOut}
            <Menu
              onOpenChange={(open) => {
                if (!open || !group.current || !level.current) return;
                setInset(
                  level.current.getBoundingClientRect().right -
                    group.current.getBoundingClientRect().right,
                );
              }}
            >
              <MenuTrigger asChild>
                <button
                  ref={level}
                  type="button"
                  aria-label={levelLabel}
                  className="h-control-md min-w-control-2xl cursor-pointer rounded-sm px-2 text-sm font-medium text-strong tabular-nums transition-control hover:bg-state-hover active:bg-state-pressed pointer-coarse:h-touch"
                >
                  {text}
                </button>
              </MenuTrigger>
              <MenuContent
                side="top"
                align="end"
                alignOffset={inset}
                sideOffset={menuOffset}
                aria-label={menuLabel}
              >
                {menu}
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
        <ToolHint label={fitLabel} shortcut={fitShortcut} side={side}>
          <ToolButton
            icon={Scan}
            label={fitLabel}
            shortcut={fitShortcut}
            onClick={onFit}
          />
        </ToolHint>
      </div>
    </TooltipProvider>
  );
}

export interface MapScaleControlsProps extends Omit<
  ComponentPropsWithRef<"div">,
  "children"
> {
  words: ZoomWords;
  /** The scale now, as the number after "1 :". It reads as the nearest round one. */
  scale: number;
  /** Called with a scale from the menu. */
  onScaleChange: (scale: number) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  /** Show the whole site. */
  onFit: () => void;
  /** Show what is selected. Leave it out when nothing is. */
  onFitSelection?: () => void;
  /** The scale button's name, given "1 : 2,500". */
  scaleLabel: (scale: string) => string;
  atMin?: boolean;
  atMax?: boolean;
  compact?: boolean;
}

const SCALES = [500, 1_000, 2_500, 5_000, 10_000, 25_000];
const figure = new Intl.NumberFormat("en-IN");
const ratio = (scale: number) => `1 : ${figure.format(scale)}`;

/** The nearest of 1, 2.5 and 5 times a power of ten: 500, 1,000, 2,500. */
export function roundScale(scale: number): number {
  const power = 10 ** Math.floor(Math.log10(scale));
  const off = (n: number) => Math.abs(Math.log(n / scale));
  return [1, 2.5, 5, 10]
    .map((n) => n * power)
    .reduce((best, n) => (off(n) < off(best) ? n : best));
}

/** Zoom on a map: the level is a scale, and the keys are the map's own. */
export function MapScaleControls({
  words,
  scale,
  onScaleChange,
  onFitSelection,
  scaleLabel,
  atMin = false,
  atMax = false,
  ...props
}: MapScaleControlsProps) {
  const now = roundScale(scale);
  const level = ratio(now);
  return (
    <ZoomGroup
      words={words}
      level={level}
      levelLabel={scaleLabel(level)}
      menuLabel={words.scale}
      fitLabel={words.fit}
      fitShortcut="F"
      atMin={atMin}
      atMax={atMax}
      menu={
        <>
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
          <MenuItem shortcut="F" onSelect={props.onFit}>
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
        </>
      }
      {...props}
    />
  );
}
