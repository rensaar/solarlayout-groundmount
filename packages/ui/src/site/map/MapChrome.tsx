import type { ReactNode } from "react";
import {
  CircleDashed,
  ImageOff,
  LandPlot,
  Layers,
  MousePointer2,
  Satellite,
  Square,
  Tag,
  X,
} from "lucide-react";
import { cn } from "@rensaar/ui";
import { ToolButton } from "../lib/ToolButton.tsx";
import { ToolHint } from "../lib/ToolHint.tsx";
import { Button } from "@rensaar/ui";
import type { CanvasLegendItem } from "@rensaar/ui";
import { Icon } from "@rensaar/ui";
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuGroup,
  MenuLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "@rensaar/ui";
import { Spinner } from "@rensaar/ui";
import { TooltipProvider } from "@rensaar/ui";
import { formatCount } from "./describe.ts";
import {
  type MapView,
  type MarkerKind,
  markerOf,
  statusesOf,
} from "./map-data.ts";
import { MapSwatch } from "./MapSwatch.tsx";
import type { ImageryState, SiteShape } from "./types.ts";
import type { MapWords } from "./words.ts";

/** What the map shows. Keep it with the project, so it is the same next time. */
export interface MapLayers {
  ground: "imagery" | "plain";
  labels: boolean;
  /** The buildable-area preview. */
  preview: boolean;
  /** Shapes left out. */
  leftOut: boolean;
}

/** Word for word, as Esri asks. */

export function MapAttribution({ children }: { children: string }) {
  return (
    <p
      data-chrome="attribution"
      className="absolute right-0 bottom-0 z-sticky m-0 max-w-full rounded-tl-sm bg-surface-overlay px-2 py-0.5 font-sans text-2xs text-default @max-tablet/map:left-0 @max-tablet/map:rounded-none @max-tablet/map:text-center"
    >
      {children}
    </p>
  );
}

/** One line over the map: what is loading, or what to choose. */
function MapStatus({
  className,
  children,
}: {
  className?: string;
  children?: ReactNode;
}) {
  return (
    // Always there, so a screen reader hears what appears in it.
    <div
      role="status"
      className={cn(
        "pointer-events-none absolute inset-x-3 top-canvas-beside-tools z-sticky flex justify-center",
        className,
      )}
    >
      {children ? (
        <div
          // The next fit goes under it. The map never moves because it came.
          data-chrome="top"
          className="pointer-events-auto flex items-center gap-2 rounded-md py-1.5 pr-3 pl-3 font-sans text-sm text-strong glass-chrome has-[button]:pr-1.5"
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}

export function ImageryStatus({
  state,
  onRetry,
  onDismiss,
  words,
}: {
  state: ImageryState;
  onRetry: () => void;
  onDismiss: () => void;
  words: MapWords["map"]["imagery"];
}) {
  return (
    <MapStatus>
      {state === "loading" ? (
        <>
          <Spinner size="sm" role="presentation" aria-hidden="true" />
          {words.loading}
        </>
      ) : state === "failed" ? (
        <>
          <Icon icon={ImageOff} className="text-warning" />
          {words.failed}
          <Button variant="ghost" size="sm" onClick={onRetry}>
            {words.retry}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            iconOnly
            aria-label={words.dismiss}
            onClick={onDismiss}
          >
            <Icon icon={X} />
          </Button>
        </>
      ) : null}
    </MapStatus>
  );
}

export function PickStatus({
  children,
  cancel,
  onCancel,
}: {
  children: ReactNode;
  cancel: string;
  onCancel: () => void;
}) {
  return (
    <MapStatus className="top-3">
      <Icon icon={MousePointer2} className="text-muted" />
      {children}
      <Button variant="ghost" size="sm" onClick={onCancel}>
        {cancel}
      </Button>
    </MapStatus>
  );
}

/** What is drawn, at the map's top right. */
export function LayersMenu({
  layers,
  onChange,
  imagery,
  leftOut,
  preview,
  words,
}: {
  words: MapWords["map"]["layers"];
  layers: MapLayers;
  onChange: (layers: MapLayers) => void;
  /** The workspace has imagery. */
  imagery: boolean;
  /** There is something for each of these to show. */
  leftOut: boolean;
  preview: boolean;
}) {
  return (
    <TooltipProvider>
      <Menu>
        <ToolHint label={words.title} side="left">
          <MenuTrigger asChild>
            <ToolButton
              icon={Layers}
              label={words.title}
              className="rounded-md glass-chrome"
            />
          </MenuTrigger>
        </ToolHint>
        <MenuContent align="end" aria-label={words.title}>
          <MenuLabel>{words.ground}</MenuLabel>
          <MenuRadioGroup
            value={imagery ? layers.ground : "plain"}
            onValueChange={(ground) => {
              onChange({ ...layers, ground: ground as MapLayers["ground"] });
            }}
          >
            <MenuRadioItem value="imagery" checkAt="end" disabled={!imagery}>
              <Icon icon={Satellite} />
              {imagery ? (
                words.imagery
              ) : (
                <span className="grid">
                  {words.imagery}
                  <span className="text-xs">{words.noImagery}</span>
                </span>
              )}
            </MenuRadioItem>
            <MenuRadioItem value="plain" checkAt="end">
              <Icon icon={Square} />
              {words.plain}
            </MenuRadioItem>
          </MenuRadioGroup>
          <MenuSeparator />
          <MenuGroup>
            <MenuLabel>{words.show}</MenuLabel>
            <MenuCheckboxItem
              checked={layers.labels}
              onCheckedChange={(labels) => {
                onChange({ ...layers, labels });
              }}
            >
              <Icon icon={Tag} />
              {words.labels}
            </MenuCheckboxItem>
            {preview ? (
              <MenuCheckboxItem
                checked={layers.preview}
                onCheckedChange={(on) => {
                  onChange({ ...layers, preview: on });
                }}
              >
                <Icon icon={LandPlot} />
                {words.preview}
              </MenuCheckboxItem>
            ) : null}
            {leftOut ? (
              <MenuCheckboxItem
                checked={layers.leftOut}
                onCheckedChange={(on) => {
                  onChange({ ...layers, leftOut: on });
                }}
              >
                <Icon icon={CircleDashed} />
                {words.leftOut}
              </MenuCheckboxItem>
            ) : null}
          </MenuGroup>
        </MenuContent>
      </Menu>
    </TooltipProvider>
  );
}

const USE_ROWS = ["plot", "obstacle", "unmarked", "left-out"] as const;
const STATUS_ROWS = ["defect", "repair", "to-check"] as const;
const CHANGE_ROWS = ["added", "corrected", "removed", "match"] as const;

/** What is on screen, with how many the whole site has of each. */
export function legendOf({
  shapes,
  visible,
  view,
  leftOut,
  buildable,
  words,
}: {
  shapes: readonly SiteShape[];
  visible: ReadonlySet<string>;
  view: MapView;
  leftOut: boolean;
  /** The preview's whole area, while it is on. */
  buildable?: string;
  words: MapWords["legend"];
}): { title: string; items: CanvasLegendItem[] } {
  const row = (
    id: string,
    name: string,
    swatch: CanvasLegendItem["swatch"],
    test: (shape: SiteShape) => boolean,
  ): CanvasLegendItem[] => {
    const those = shapes.filter(test);
    return those.some((s) => visible.has(s.id))
      ? [{ id, name, swatch, value: formatCount(those.length) }]
      : [];
  };
  const marker = (kind: MarkerKind) => <MapSwatch of={{ marker: kind }} />;

  if (buildable !== undefined)
    return {
      title: words.preview.title,
      items: [
        {
          id: "buildable",
          name: words.preview.buildable,
          swatch: <MapSwatch of={{ buildable: true }} />,
          value: buildable,
        },
        ...row(
          "plot",
          words.preview.plots,
          <MapSwatch of={{ use: "plot", edgeOnly: true }} />,
          (s) => s.use === "plot",
        ),
        ...row(
          "obstacle",
          words.preview.obstacles,
          <MapSwatch of={{ use: "obstacle" }} />,
          (s) => s.use === "obstacle",
        ),
      ],
    };
  if (view === "changes")
    return {
      title: words.changes,
      items: [
        ...row(
          "unchanged",
          words.unchanged,
          <MapSwatch of={{ use: "plot" }} />,
          // A shape not marked as a plot or obstacle is not on the site.
          (s) =>
            (s.use === "plot" || s.use === "obstacle") &&
            markerOf(s, view) === undefined,
        ),
        ...CHANGE_ROWS.flatMap((kind) =>
          row(kind, words[kind], marker(kind), (s) => s.change === kind),
        ),
      ],
    };
  return {
    title: words.title,
    items: [
      ...USE_ROWS.flatMap((use) =>
        use === "left-out" && !leftOut
          ? []
          : row(
              use,
              words.use[use],
              <MapSwatch of={{ use }} />,
              (s) => s.use === use,
            ),
      ),
      ...STATUS_ROWS.flatMap((kind) =>
        row(kind, words.status[kind], marker(kind), (s) =>
          statusesOf(s).some((status) => status === kind),
        ),
      ),
    ],
  };
}
