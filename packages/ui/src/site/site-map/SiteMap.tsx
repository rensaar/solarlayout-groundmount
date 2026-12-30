"use client";

import {
  type ComponentPropsWithRef,
  type ReactNode,
  type Ref,
  useCallback,
  useContext,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Map as MapLibre } from "maplibre-gl";
import {
  Hand,
  Info,
  List,
  MonitorX,
  SquareDashedMousePointer,
} from "lucide-react";
import { component, size } from "@rensaar/tokens";
import {
  Button,
  CanvasLegend,
  CanvasToolbar,
  type CanvasToolGroup,
  cn,
  EmptyState,
  Icon,
  Tooltip,
  TooltipProvider,
} from "@rensaar/ui";
import { formatCount } from "../../lib/count";
import { useMergedRefs } from "../../lib/refs";
import { fill, plural } from "../../lib/words";
import {
  addDrawImages,
  drawStyle,
  ImageryStatus,
  MapAttribution,
  MapCompass,
  MapCross,
  type MapDrawing,
  type MapImagery,
  type MapPosition,
  MapStep,
  type MapStepMessage,
  type MapTokens,
  FitButton,
  MapZoom,
  scaleAt,
  useCanvasSize,
  useDrawing,
  useImagery,
  useMap,
  useMoving,
  zoomForScale,
} from "../../map-base";
import { boundsOf, touches } from "../../map-base/geometry";
import { describeShape } from "./describe";
import { extentOf, featuresOf, type SiteMapView, typeIcon } from "./map-data";
import { MapFoldContext } from "./map-fold";
import { MARKER_IMAGES } from "./map-icons";
import {
  type Buildable,
  type SiteMapOutline,
  type SiteMapPreview,
} from "./map-overlay";
import { addImages } from "./map-shapes";
import { siteStyle } from "./map-style";
import { GLYPH_STROKE } from "./MapSwatch";
import { marqueeBox } from "./marquee";
import { LayersMenu, legendOf, type SiteMapLayers } from "./SiteMapChrome";
import type { ObstacleType, SiteShape } from "./types";
import type { SiteMapChoosing } from "./use-choosing";
import { FLIGHT, useFlying } from "./use-flying";
import { useKeys } from "./use-keys";
import { usePointing } from "./use-pointing";
import { useShapeStates } from "./use-shape-states";
import type { SiteMapWords } from "./words";

/** What a page can ask of its map. */
export interface SiteMapHandle {
  /** Show the whole site. */
  fit: () => void;
  /** Fly to these shapes. */
  zoomTo: (ids: readonly string[]) => void;
  /** Fly to this shape, but only when it is out of view or too small to see. */
  show: (id: string) => void;
  focus: () => void;
}

/** An obstacle being drawn on the map. */
export interface SiteMapDrawing extends Omit<MapDrawing, "marker"> {
  /** What it is, for the marker of a point. */
  obstacleType: ObstacleType;
}

/** A point on the map that the person can drag to another place. */
export interface SiteMapMovable {
  id: string;
  /** Where it was let go, until the shapes have it there. */
  to?: MapPosition;
  onMove: (to: MapPosition) => void;
}

export interface SiteMapProps extends Omit<
  ComponentPropsWithRef<"div">,
  "children"
> {
  /** Every shape of the site or the draft. Keep the same array while it is the same. */
  shapes: readonly SiteShape[];
  selectedIds: readonly string[];
  /**
   * A click selected a shape, or none. `also` has the other shapes under it,
   * the likeliest first. Without this a click only says the shape's name.
   */
  onSelectedIdsChange?: (ids: string[], also: readonly string[]) => void;
  /** Whether the legend's list shows, when the app keeps the choice. */
  legendOpen?: boolean;
  onLegendOpenChange?: (open: boolean) => void;
  /** The tools to look and to choose with. Absent where people only look. */
  choosing?: SiteMapChoosing;
  /** The points that are chosen so far, in their order. Each has its number. */
  pointIds?: readonly string[];
  /**
   * The page asks what the shapes are: the pointer says each one's name, and a
   * finger finds a thin line near it.
   */
  looks?: boolean;
  /** What the shapes are for, or what changed. Default "use". */
  view?: SiteMapView;
  /** What is drawn, when the page keeps it for the project. */
  layers?: SiteMapLayers;
  onLayersChange?: (layers: SiteMapLayers) => void;
  /** Without it the map is the plain ground. */
  imagery?: MapImagery;
  /** The buildable-area preview, which Map layers then offers. */
  buildable?: Buildable;
  /** The shapes to show first, such as the one being asked about. Without them the map starts on everything. */
  startAt?: readonly string[];
  /**
   * What the person is drawing. The map then only draws: nothing on it is
   * hovered, selected or marked. Keep the same object while it is the same.
   */
  drawing?: SiteMapDrawing;
  /** What the person can do next, over the map. It takes the place of what the imagery has to say. */
  message?: MapStepMessage;
  /** What a fix would do. */
  preview?: SiteMapPreview;
  /** Outlines drawn over the shapes with their names, such as the suggested ones being chosen. Keep the same array while it is the same. */
  outlines?: readonly SiteMapOutline[];
  /**
   * The page's `<ToastViewport within="map" />`: toasts then show at the foot
   * of the map, clear of a phone's sheet.
   */
  toasts?: ReactNode;
  /** The app's words, from its catalog. */
  words: SiteMapWords;
  /**
   * A selected point that a drag moves, so that moving the map never moves
   * one. While `drawing` asks for its new place, a drag still moves it.
   */
  movable?: SiteMapMovable;
  /** Something that just happened, for screen readers: "312 shapes marked as left out." */
  announcement?: string;
  mapRef?: Ref<SiteMapHandle>;
}

const toolsOf = (words: SiteMapWords["map"]["tools"]): CanvasToolGroup[] => [
  {
    label: words.label,
    tools: [
      { value: "look", label: words.look, icon: Hand, shortcut: "H" },
      {
        value: "choose",
        label: words.choose,
        icon: SquareDashedMousePointer,
        shortcut: "S",
      },
    ],
  },
];

const LAYERS: SiteMapLayers = {
  ground: "imagery",
  labels: true,
  preview: false,
  leftOut: true,
};

const NONE: readonly string[] = [];
/** From this many shapes in view, the map says how many. */
const MANY = 500;
/** From this zoom on, every shape has its full look and its name. */
const DETAIL = Number.parseFloat(component["map-detail-zoom"]);

/** The corners of a box, by its edges in degrees. */
const cornersOf = (box: ReturnType<typeof boundsOf>): MapPosition[] =>
  box
    ? [
        [box[0], box[1]],
        [box[2], box[3]],
      ]
    : [];

/**
 * A site over satellite imagery: its plots, its obstacles and whatever is not
 * marked yet. A click looks at a shape and changes nothing. Where the page lets
 * people choose shapes, a tool of its own does that. MapLibre draws it. Every
 * value comes from the tokens, read when it loads and when the theme changes.
 */
export function SiteMap({
  shapes,
  selectedIds,
  onSelectedIdsChange,
  legendOpen,
  onLegendOpenChange,
  choosing,
  pointIds = NONE,
  looks = false,
  view = "use",
  layers: layersProp,
  onLayersChange,
  imagery,
  buildable,
  drawing,
  message,
  startAt,
  preview,
  outlines,
  toasts,
  words: { map: words, legend: legendWords },
  movable,
  announcement,
  mapRef,
  className,
  ref,
  ...props
}: SiteMapProps) {
  const own = useRef<HTMLDivElement>(null);
  const mergedRef = useMergedRefs(own, ref);
  const surface = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const icons = useRef<HTMLDivElement>(null);
  const { compact, short, tight } = useCanvasSize(own);
  const fold = useContext(MapFoldContext);
  /** The controls are few and in the corners. */
  const small = compact || fold !== undefined;

  const tools = drawing ? undefined : choosing;
  const isChoosing = tools?.isOn === true;
  const [ownLayers, setOwnLayers] = useState(LAYERS);
  const layers = layersProp ?? ownLayers;
  const setLayers = (next: SiteMapLayers) => {
    setOwnLayers(next);
    onLayersChange?.(next);
  };

  const byId = useMemo(() => new Map(shapes.map((s) => [s.id, s])), [shapes]);
  const boxes = useMemo(
    () => shapes.map((s) => [s, boundsOf([s.geometry])] as const),
    [shapes],
  );
  const features = useMemo(
    () => featuresOf(shapes, view, words.change),
    [shapes, view, words],
  );
  const selected = useMemo(() => new Set(selectedIds), [selectedIds]);
  // In the file's order, whatever order they were chosen in.
  const chosen = useMemo(
    () => shapes.filter((s) => selected.has(s.id)),
    [shapes, selected],
  );
  const points = useMemo(
    () => pointIds.flatMap((id) => byId.get(id) ?? []),
    [pointIds, byId],
  );

  const wantsImagery = imagery !== undefined && layers.ground === "imagery";
  const previewing = buildable !== undefined && layers.preview;
  const [imageryBroken, setImageryBroken] = useState(false);
  const showsImagery = wantsImagery && !imageryBroken;
  const { labels, leftOut } = layers;
  const content = useCallback(
    (t: MapTokens) => {
      const site = siteStyle(t, {
        imagery: showsImagery,
        labels,
        leftOut,
        preview: previewing,
      });
      const drawn = drawStyle(t, {
        edge: "color-map-obstacle",
        pattern: "hatch",
      });
      return {
        sources: { ...site.sources, ...drawn.sources },
        layers: [...site.layers, ...drawn.layers],
      };
    },
    [showsImagery, labels, leftOut, previewing],
  );
  const first = useMemo(
    () => shapes.flatMap((s) => extentOf(s, view)),
    [shapes, view],
  );
  const names = useMemo(() => shapes.map((s) => s.label ?? s.name), [shapes]);
  const { map, failed, camera, bounds } = useMap(host, {
    imagery: showsImagery ? imagery : undefined,
    content,
    addImages: (on: MapLibre, t: MapTokens) => {
      if (icons.current) addImages(on, t, icons.current);
      addDrawImages(on, t);
    },
    first,
    labels: names,
  });
  const tiles = useImagery(map, wantsImagery ? imagery.tiles : undefined);
  if (tiles.broken !== imageryBroken) setImageryBroken(tiles.broken);

  /** The shape reached with [ and ]. */
  const [stepped, setStepped] = useState<string>();
  const [said, setSaid] = useState("");

  const { obstacleType } = drawing ?? {};
  const drawn = useMemo(
    () =>
      drawing && obstacleType
        ? { ...drawing, marker: typeIcon(obstacleType) }
        : undefined,
    [drawing, obstacleType],
  );
  const draw = useDrawing(map, surface, drawn);
  const held = useMemo(() => {
    const shape = movable && byId.get(movable.id);
    return movable && shape?.geometry.type === "Point"
      ? {
          at: shape.geometry.coordinates,
          to: movable.to,
          onMove: movable.onMove,
          circle: shape.canopyWidth,
          marker: shape.obstacleType && typeIcon(shape.obstacleType),
        }
      : undefined;
  }, [movable, byId]);
  const moving = useMoving(map, surface, held);

  // --- Pointing ------------------------------------------------------------

  /** Looks at the first of the shapes under a click, or at none. */
  const look = ([id, ...also]: readonly string[]) => {
    // Where the page has nothing to say about it, its name still shows.
    if (!onSelectedIdsChange) setStepped(id);
    else if (id !== undefined) onSelectedIdsChange([id], also);
    else if (selectedIds.length > 0) onSelectedIdsChange([], []);
  };
  const { hovered, marquee, handlers, cancel } = usePointing(map, host, {
    byId,
    looks,
    leftOut,
    tools,
    drawing: drawing && draw.handlers,
    moving,
    onPress: () => {
      setStepped(undefined);
    },
    onLook: look,
  });
  // What the keys were on stands down.
  if (drawing && stepped !== undefined) setStepped(undefined);

  const pointed = stepped ?? hovered;
  const named = byId.get((looks ? pointed : stepped) ?? "");
  const ready = useShapeStates(map, {
    features,
    byId,
    chosen,
    selected,
    points,
    pointIds,
    pointed,
    named,
    preview,
    outlines,
    buildable: previewing ? buildable : undefined,
  });

  // --- What is in view -----------------------------------------------------

  const visible = useMemo(() => {
    if (!bounds) return shapes;
    return boxes
      .filter(([, box]) => box && touches(box, bounds))
      .map(([shape]) => shape);
  }, [boxes, shapes, bounds]);
  const visibleIds = useMemo(
    () => new Set(visible.map((s) => s.id)),
    [visible],
  );
  const legend = useMemo(
    () =>
      legendOf({
        shapes,
        visible: visibleIds,
        view,
        leftOut: layers.leftOut,
        buildable: previewing ? buildable.total : undefined,
        words: legendWords,
      }),
    [
      shapes,
      visibleIds,
      view,
      layers.leftOut,
      previewing,
      buildable,
      legendWords,
    ],
  );

  // --- Moving --------------------------------------------------------------

  const { fly, show, zoomBy, zoomTo } = useFlying(map, own, {
    shapes,
    byId,
    view,
    small,
    startAt,
  });
  useImperativeHandle(mapRef, () => ({
    fit: () => {
      fly();
    },
    zoomTo: (ids) => {
      fly(ids);
    },
    show,
    focus: () => surface.current?.focus({ preventScroll: true }),
  }));
  const onKeyDown = useKeys(map, {
    drawing: drawing && draw.onKey,
    tools,
    visible,
    leftOut,
    stepped,
    onStep: (shape) => {
      setStepped(shape?.id);
      if (shape) setSaid(describeShape(shape, words.say));
    },
    selectedIds,
    onClear:
      onSelectedIdsChange &&
      (() => {
        onSelectedIdsChange([], []);
      }),
    onLook: (id) => {
      look([id]);
    },
    fly,
    zoomBy,
    letGo: cancel,
  });

  // --- What to do next -----------------------------------------------------

  /** On a narrow map the message for a drawing is where thumbs are, in the place of the legend and the zoom. */
  const docked =
    compact && !fold && ((drawing !== undefined && draw.cross) || isChoosing);
  /** What the message may not cover: what is drawn, or else what is selected. */
  const inHand = useMemo(
    () =>
      drawing
        ? drawing.corners
        : chosen.length === 1
          ? chosen.flatMap((shape) => cornersOf(boundsOf([shape.geometry])))
          : [],
    [drawing, chosen],
  );
  // --- What is said --------------------------------------------------------

  const counted = chosen.length;
  const only = counted === 1 ? chosen[0] : undefined;
  const summary = only
    ? describeShape(only, words.say)
    : counted > 0
      ? fill(words.say.selected, { count: formatCount(counted) })
      : "";
  const [before, setBefore] = useState({ selectedIds, announcement });
  if (
    before.selectedIds !== selectedIds ||
    before.announcement !== announcement
  ) {
    setBefore({ selectedIds, announcement });
    // What the page has to say is about the same act, and says more.
    if (before.announcement !== announcement && announcement)
      setSaid(announcement);
    else if (before.selectedIds !== selectedIds)
      setSaid(summary || words.say.none);
  }

  // What the mark under the pointer means.
  const hinted = byId.get(hovered ?? "")?.hint;
  const mark = hinted
    ? features.find(
        ({ properties: p }) => p.shape === hovered && p.kind === "status",
      )?.geometry
    : undefined;
  const markAt =
    map && mark?.type === "Point"
      ? map.project([mark.coordinates[0], mark.coordinates[1]])
      : undefined;

  const label = plural(shapes.length, words.label);
  const name =
    counted > 0
      ? fill(words.label.selected, { label, selected: formatCount(counted) })
      : label;

  const inView = fill(words.inView, {
    shown: formatCount(visible.length),
    total: formatCount(shapes.length),
  });
  const zoom = camera?.zoom ?? 0;
  const latitude = camera?.latitude ?? 0;
  const scale = camera ? scaleAt(zoom, latitude) : undefined;
  const below = compact ? "bottom-map-foot-narrow" : "bottom-map-foot";
  const frame = cn(
    "@container/map relative isolate min-h-chart-min-height overflow-hidden bg-map-ground font-sans map-surface",
    className,
  );
  const live = (
    <div role="status" className="sr-only">
      {said}
    </div>
  );

  if (failed)
    return (
      <div
        ref={mergedRef}
        role="region"
        aria-label={name}
        className={frame}
        {...props}
      >
        <div className="absolute inset-0 grid place-items-center overflow-y-auto">
          <EmptyState
            icon={MonitorX}
            title={words.noMap.title}
            description={words.noMap.body}
            action={
              drawing ? (
                <Button onClick={drawing.onStop}>{drawing.words.cancel}</Button>
              ) : undefined
            }
          />
        </div>
        {toasts}
        {live}
      </div>
    );

  return (
    <div ref={mergedRef} className={frame} {...props}>
      <div
        ref={surface}
        role="application"
        aria-label={name}
        aria-busy={!ready}
        // One tab stop, with keys of its own: a map is worked, not read.
        tabIndex={0}
        onKeyDown={onKeyDown}
        {...handlers}
        className="peer absolute inset-0 outline-none"
      >
        <div
          ref={host}
          className={cn(
            "absolute inset-0 touch-none overflow-hidden select-none [&_canvas]:absolute [&_canvas]:top-0 [&_canvas]:left-0",
            (drawing && draw.over) || moving.over
              ? "cursor-move"
              : hovered !== undefined && !marquee
                ? "cursor-pointer"
                : drawing || isChoosing
                  ? "cursor-crosshair"
                  : "cursor-grab active:cursor-grabbing",
          )}
        />
        {markAt && !marquee ? (
          <TooltipProvider>
            <Tooltip content={hinted}>
              <span
                data-part="mark"
                className="absolute size-map-marker-size -translate-1/2 rounded-full"
                // Where the mark is.
                style={{ left: markAt.x, top: markAt.y }}
              />
            </Tooltip>
          </TooltipProvider>
        ) : null}
        {marquee ? (
          <div
            data-marquee=""
            className="pointer-events-none absolute map-marquee"
            // Where the drag is.
            style={marqueeBox(marquee, camera?.bearing ?? 0)}
          />
        ) : null}
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-sticky hidden map-focus peer-focus-visible:block"
      />

      {tools ? (
        <div data-chrome="top" className="absolute top-3 left-3 z-sticky">
          <CanvasToolbar
            row
            compact={false}
            aria-label={words.tools.label}
            groups={toolsOf(words.tools)}
            value={isChoosing ? "choose" : "look"}
            onValueChange={(next) => {
              tools.onChange(next === "choose");
            }}
          />
        </div>
      ) : null}
      <div
        // With little height, what the map shows whole may go under it.
        data-chrome={fold ? undefined : "top"}
        className="absolute top-3 right-3 z-sticky"
      >
        <LayersMenu
          words={words.layers}
          layers={layers}
          onChange={setLayers}
          imagery={imagery !== undefined}
          preview={buildable !== undefined}
          leftOut={shapes.some((s) => s.use === "left-out")}
        >
          {fold ? (
            <FitButton
              label={words.zoom.fit}
              side="left"
              onFit={() => {
                fly();
              }}
            />
          ) : null}
        </LayersMenu>
      </div>
      {message ? (
        <MapStep
          message={message}
          drawing={drawn}
          state={draw}
          docked={docked}
          beside={fold !== undefined}
          map={map}
          clearOf={inHand}
          onClosed={() => {
            surface.current?.focus({ preventScroll: true });
          }}
        />
      ) : null}
      {map && drawn && draw.cross ? <MapCross /> : null}
      <ImageryStatus
        words={words.imagery}
        state={
          wantsImagery && message?.text === undefined ? tiles.state : "quiet"
        }
        onRetry={() => {
          tiles.retry();
          // The notice takes its buttons with it.
          surface.current?.focus({ preventScroll: true });
        }}
        onDismiss={() => {
          tiles.dismiss();
          surface.current?.focus({ preventScroll: true });
        }}
      />

      <div
        data-chrome="bottom"
        className={cn(
          "pointer-events-none absolute inset-x-3 z-sticky flex items-end justify-between gap-3",
          below,
        )}
      >
        {/* The message for a drawing is here on a narrow map, with the cross. */}
        <div
          className={cn(
            "pointer-events-auto grid min-w-0 justify-items-start gap-2",
            docked && "invisible",
          )}
        >
          {/* A phone's map above a question has no room for it. */}
          {visible.length > MANY && !(compact && short) && !fold ? (
            <div className="flex items-center gap-2 rounded-md px-3 py-1.5 text-sm text-strong glass-chrome">
              <Icon icon={Info} className="text-muted" />
              {zoom < DETAIL ? fill(words.inViewFar, { inView }) : inView}
            </div>
          ) : null}
          <div className="flex items-end gap-2">
            {fold?.button}
            {fold?.isOpen === false ? null : (
              <>
                {legend.items.length > 0 ? (
                  <CanvasLegend
                    compact={compact}
                    title={legend.title}
                    items={legend.items}
                    open={legendOpen}
                    onOpenChange={onLegendOpenChange}
                    icon={List}
                  />
                ) : null}
                <MapCompass
                  camera={camera}
                  words={words.north}
                  onNorthUp={() => {
                    map?.easeTo({ bearing: 0, duration: FLIGHT });
                    // On a narrow map it goes once north is up.
                    if (compact)
                      surface.current?.focus({ preventScroll: true });
                  }}
                />
              </>
            )}
          </div>
        </div>
        {scale === undefined || docked || fold ? null : (
          <div className="pointer-events-auto flex-none">
            <MapZoom
              compact={compact}
              // A phone's map has no room for a message beside the column.
              fitOnly={tight || (short && message?.text !== undefined)}
              scale={scale}
              words={words}
              onScaleChange={(next) => {
                zoomTo(zoomForScale(next, latitude));
              }}
              onZoomIn={() => {
                zoomBy(1);
              }}
              onZoomOut={() => {
                zoomBy(-1);
              }}
              onFit={() => {
                fly();
              }}
              onFitSelection={
                selectedIds.length > 0
                  ? () => {
                      fly(selectedIds);
                    }
                  : undefined
              }
              atMin={map ? zoom <= map.getMinZoom() : false}
              atMax={map ? zoom >= map.getMaxZoom() : false}
            />
          </div>
        )}
      </div>
      {wantsImagery && imagery ? (
        <MapAttribution>{imagery.attribution}</MapAttribution>
      ) : null}
      {toasts}
      {live}
      <div ref={icons} hidden>
        {MARKER_IMAGES.map(({ id, icon: Glyph }) => (
          <Glyph
            key={id}
            data-marker={id}
            size={size["icon-xs"]}
            strokeWidth={GLYPH_STROKE}
          />
        ))}
      </div>
    </div>
  );
}
