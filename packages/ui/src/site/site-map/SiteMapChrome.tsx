import type { ReactNode } from "react";
import {
  CircleDashed,
  LandPlot,
  Layers,
  MousePointer2,
  Tag,
} from "lucide-react";
import { space } from "@rensaar/tokens";
import {
  Button,
  type CanvasLegendItem,
  Icon,
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuGroup,
  MenuLabel,
  MenuSeparator,
  MenuTrigger,
  ToolButton,
  ToolHint,
  TooltipProvider,
} from "@rensaar/ui";
import { formatCount } from "../../lib/count";
import { type MapGround, MapGroundChoice, MapStatus } from "../../map-base";
import {
  type MarkerKind,
  markerOf,
  type SiteMapView,
  statusesOf,
} from "./map-data";
import { MapSwatch } from "./MapSwatch";
import type { SiteShape } from "./types";
import type { SiteMapWords } from "./words";

/** What the map shows. Keep it with the project, so it is the same next time. */
export interface SiteMapLayers {
  ground: MapGround;
  labels: boolean;
  /** The buildable-area preview. */
  preview: boolean;
  /** Shapes left out. */
  leftOut: boolean;
}

/** What to choose on the map, and the way out of choosing. */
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
    <MapStatus className="top-3 mt-0 pointer-coarse:mt-0">
      <Icon icon={MousePointer2} className="text-muted" />
      {children}
      <Button variant="ghost" size="sm" onClick={onCancel}>
        {cancel}
      </Button>
    </MapStatus>
  );
}

// The menu is placed from its button, and has to hang from the chrome round it.
const CHROME_SPACE = Number.parseFloat(space["space-1"]);
const MENU_GAP = Number.parseFloat(space["space-2"]);

/** What is drawn, at the map's top right. */
export function LayersMenu({
  layers,
  onChange,
  imagery,
  leftOut,
  preview,
  words,
  children,
}: {
  words: SiteMapWords["map"]["layers"];
  layers: SiteMapLayers;
  onChange: (layers: SiteMapLayers) => void;
  /** The workspace has imagery. */
  imagery: boolean;
  /** There is something for each of these to show. */
  leftOut: boolean;
  preview: boolean;
  /** Another button under this one. */
  children?: ReactNode;
}) {
  return (
    <TooltipProvider>
      <Menu>
        <div className="inline-flex flex-col gap-0.5 rounded-md p-1 glass-chrome">
          <ToolHint label={words.title} side="left">
            <MenuTrigger asChild>
              <ToolButton icon={Layers} label={words.title} />
            </MenuTrigger>
          </ToolHint>
          {children}
        </div>
        <MenuContent
          align="end"
          alignOffset={-CHROME_SPACE}
          sideOffset={CHROME_SPACE + MENU_GAP}
          aria-label={words.title}
        >
          <MapGroundChoice
            ground={layers.ground}
            onChange={(ground) => {
              onChange({ ...layers, ground });
            }}
            available={imagery}
            words={words}
          />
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
const CHANGE_ROWS = ["added", "corrected", "removed"] as const;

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
  view: SiteMapView;
  leftOut: boolean;
  /** The preview's whole area, while it is on. */
  buildable?: string;
  words: SiteMapWords["legend"];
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
