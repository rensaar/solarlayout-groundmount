"use client";

import {
  type ComponentPropsWithRef,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type Ref,
  useCallback,
  useContext,
  useEffect,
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
import { component, duration, size } from "@rensaar/tokens";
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
  fitPadding,
  fitTo,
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
  readMapTokens,
  scaleAt,
  setFeatures,
  startZoom,
  useCanvasSize,
  useDrawing,
  useImagery,
  useMap,
  useMoving,
  zoomForScale,
} from "../../map-base";
import { anchorOf, boundsOf, distance, touches } from "../../map-base/geometry";
import { describeShape } from "./describe";
import {
  extentOf,
  featuresOf,
  markerOf,
  type SiteMapView,
  typeIcon,
} from "./map-data";
import { MapFoldContext } from "./map-fold";
import { MARKER_IMAGES } from "./map-icons";
import {
  type Buildable,
  overlayOf,
  type SiteMapOutline,
  type SiteMapPreview,
  taggedOf,
} from "./map-overlay";
import { addImages, selectionFit, shapesUnder } from "./map-shapes";
import { OVERLAY, SHAPES, siteStyle } from "./map-style";
import { GLYPH_STROKE } from "./MapSwatch";
import { LayersMenu, legendOf, type SiteMapLayers } from "./SiteMapChrome";
import type { ObstacleType, SiteShape } from "./types";
import type { SiteMapWords } from "./words";

/** A rectangle drawn on the map, by its edges in degrees. West lies east of east across the 180th meridian. */
export interface SweptArea {
  /** Whether the map shows the shapes left out: hidden ones are not to be selected. */
  leftOut: boolean;
  west: number;
  south: number;
  east: number;
  north: number;
}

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

/** Choosing shapes on the map with a tool of its own, beside the one that looks and moves. */
export interface SiteMapChoosing {
  /** The tool that chooses is on. A page starts with it off. */
  isOn: boolean;
  onChange: (isOn: boolean) => void;
  /** A click chose this shape, or takes it out again. */
  onChoose: (id: string) => void;
  /**
   * An area was drawn. Which shapes it holds is a rule, so the page asks for
   * them. Shift and a drag draw one with either tool.
   */
  onSweep: (area: SweptArea, how: "add" | "remove") => void;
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
const FLIGHT = Number.parseFloat(duration["duration-slower"]);
const POINT = Number.parseFloat(size["map-point-radius"]);
/** A finger covers more than a mouse's tip does. */
const REACH = { mouse: 0, pen: POINT, touch: 2 * POINT };
/** What a finger can hit, where people ask what each shape is. */
const ASKED = {
  ...REACH,
  mouse: POINT / 2,
  touch: Number.parseFloat(size["target-touch"]) / 2,
};
/** A second click this soon, in milliseconds, and this near belongs to the first. */
const DOUBLE = { within: 500, near: 4 * POINT };
/** The closest the map goes when it flies to something small. */
const CLOSE = 19;
/** From this many shapes in view, the map says how many. */
const MANY = 500;
/** From this zoom on, every shape has its full look and its name. */
const DETAIL = Number.parseFloat(component["map-detail-zoom"]);

/** The map's own keys that also work while a person draws: zoom, and Fit. */
const DRAWING_KEYS = new Set(["+", "=", "-", "_", "−", "f"]);

interface Press {
  id: number;
  x: number;
  y: number;
  touch: boolean;
  sweeping: boolean;
  moved: boolean;
}

/** Where a drag began, and where it is now. */
interface Marquee {
  from: { x: number; y: number };
  to: { x: number; y: number };
}

/** The corners of a box, by its edges in degrees. */
const cornersOf = (box: ReturnType<typeof boundsOf>): MapPosition[] =>
  box
    ? [
        [box[0], box[1]],
        [box[2], box[3]],
      ]
    : [];

/**
 * The drawn area on the screen. Its sides run north and east, so on a turned
 * map it is turned too: what is drawn is exactly what is asked for.
 */
function marqueeBox({ from, to }: Marquee, bearing: number) {
  const turn = (bearing * Math.PI) / 180;
  const [x, y] = [to.x - from.x, to.y - from.y];
  const width = Math.abs(x * Math.cos(turn) - y * Math.sin(turn));
  const height = Math.abs(x * Math.sin(turn) + y * Math.cos(turn));
  return {
    left: (from.x + to.x - width) / 2,
    top: (from.y + to.y - height) / 2,
    width,
    height,
    rotate: `${String(-bearing)}deg`,
  };
}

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

  const [hovered, setHovered] = useState<string>();
  /** The shape reached with [ and ]. */
  const [stepped, setStepped] = useState<string>();
  const [marquee, setMarquee] = useState<Marquee>();
  const [said, setSaid] = useState("");
  const press = useRef<Press | null>(null);
  const pointers = useRef(new Set<number>());

  const { obstacleType } = drawing ?? {};
  const drawn = useMemo(
    () =>
      drawing && obstacleType
        ? { ...drawing, marker: typeIcon(obstacleType) }
        : undefined,
    [drawing, obstacleType],
  );
  const draw = useDrawing(map, surface, drawn);
  const drawingNow = drawing !== undefined;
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
  // A finger that is down as a drawing starts or stops is let go elsewhere.
  useEffect(() => {
    pointers.current.clear();
    press.current = null;
  }, [drawingNow]);
  /** Whether the first click of a double-click was the drawing's. */
  const drew = useRef(false);
  // What the pointer was on stands down.
  if (drawing && hovered !== undefined) setHovered(undefined);
  if (drawing && stepped !== undefined) setStepped(undefined);

  // --- What is drawn -------------------------------------------------------

  useEffect(() => {
    if (map) setFeatures(map, SHAPES, features);
  }, [map, features]);

  // Until the shapes are drawn there is nothing to press or to select.
  const [ready, setReady] = useState<typeof map>(null);
  useEffect(() => {
    if (!map) return;
    const onRender = () => {
      if (!map.isSourceLoaded(SHAPES)) return;
      map.off("render", onRender);
      setReady(map);
    };
    map.on("render", onRender);
    return () => {
      map.off("render", onRender);
    };
  }, [map]);

  const pointed = stepped ?? hovered;
  const named = byId.get((looks ? pointed : stepped) ?? "");
  useEffect(() => {
    if (!map) return;
    setFeatures(
      map,
      OVERLAY,
      overlayOf({
        shapes: byId,
        selected: chosen,
        named,
        points,
        preview,
        outlines,
        buildable: previewing ? buildable : undefined,
      }),
    );
  }, [
    map,
    byId,
    chosen,
    named,
    points,
    preview,
    outlines,
    previewing,
    buildable,
  ]);

  // Its parts are drawn in its place.
  const previewed = preview && "keep" in preview ? preview.shape : undefined;
  const picked = useRef(new Set<string>());
  useEffect(() => {
    if (!map) {
      picked.current = new Set();
      return;
    }
    const next = new Set([...selected, ...pointIds]);
    if (previewed) next.delete(previewed);
    for (const id of picked.current)
      if (!next.has(id))
        map.removeFeatureState({ source: SHAPES, id }, "selected");
    for (const id of next)
      if (!picked.current.has(id))
        map.setFeatureState({ source: SHAPES, id }, { selected: true });
    picked.current = next;
  }, [map, selected, pointIds, previewed]);

  // Its tag says its name, so its label stands down.
  // The same where its parts have letters.
  const tagged = JSON.stringify([
    ...taggedOf({ selected: chosen, named, preview }).map(({ id }) => id),
    ...(previewed === undefined ? [] : [previewed]),
  ]);
  useEffect(() => {
    if (!map) return;
    const ids = JSON.parse(tagged) as string[];
    for (const id of ids)
      map.setFeatureState({ source: SHAPES, id }, { tagged: true });
    return () => {
      if (!map.getSource(SHAPES)) return;
      for (const id of ids)
        map.removeFeatureState({ source: SHAPES, id }, "tagged");
    };
  }, [map, tagged]);

  useEffect(() => {
    if (!map || previewed === undefined) return;
    map.setFeatureState({ source: SHAPES, id: previewed }, { parted: true });
    return () => {
      if (map.getSource(SHAPES))
        map.removeFeatureState({ source: SHAPES, id: previewed }, "parted");
    };
  }, [map, previewed]);

  const outlined =
    pointed !== undefined && !selected.has(pointed) ? pointed : undefined;
  useEffect(() => {
    if (!map || outlined === undefined) return;
    map.setFeatureState({ source: SHAPES, id: outlined }, { hover: true });
    return () => {
      // The map may have gone in the same breath.
      if (map.getSource(SHAPES))
        map.removeFeatureState({ source: SHAPES, id: outlined }, "hover");
    };
  }, [map, outlined]);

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

  const fly = useCallback(
    (ids?: readonly string[], duration = FLIGHT) => {
      if (!map || !own.current) return;
      const t = readMapTokens(own.current);
      if (!ids) {
        fitTo(
          map,
          [...byId.values()].flatMap((s) => extentOf(s, view)),
          {
            padding: fitPadding(own.current, t, small),
            duration: FLIGHT,
            maxZoom: CLOSE,
          },
        );
        return;
      }
      const those = ids.flatMap((id) => byId.get(id) ?? []);
      const drawn = those.flatMap((s) => extentOf(s, view));
      const box = boundsOf(drawn);
      if (!box) return;
      const marked = those.some(
        (s) =>
          markerOf(s, view) !== undefined ||
          (s.use === "obstacle" && s.obstacleType !== undefined),
      );
      fitTo(map, drawn, {
        ...selectionFit(
          fitPadding(own.current, t, small, true),
          t,
          marked,
          (box[1] + box[3]) / 2,
        ),
        duration,
      });
    },
    [map, byId, view, small],
  );
  /** Whether a shape is in view, and large enough there to see. */
  const isSeen = (id: string) => {
    const shape = byId.get(id);
    const box = shape && boundsOf([shape.geometry]);
    if (!map || !box || !own.current) return true;
    const [a, b] = [
      map.project([box[0], box[3]]),
      map.project([box[2], box[1]]),
    ];
    const { width, height } = own.current.getBoundingClientRect();
    const isIn =
      Math.min(a.x, b.x) >= 0 &&
      Math.max(a.x, b.x) <= width &&
      Math.min(a.y, b.y) >= 0 &&
      Math.max(a.y, b.y) <= height;
    return (
      isIn &&
      (shape.geometry.type === "Point" ||
        Math.hypot(b.x - a.x, b.y - a.y) >= ASKED.touch)
    );
  };
  const start = useRef<() => void>(undefined);
  useEffect(() => {
    start.current = () => {
      if (!map || !own.current) return;
      if (startAt && startAt.length > 0) {
        fly(startAt, 0);
        return;
      }
      const t = readMapTokens(own.current);
      fitTo(
        map,
        shapes.flatMap((s) => extentOf(s, view)),
        {
          padding: fitPadding(own.current, t, small),
          duration: 0,
          maxZoom: startZoom(t),
        },
      );
    };
  });
  // The controls come with the map, so only now is there something to clear.
  useEffect(() => {
    if (map) start.current?.();
  }, [map]);

  useImperativeHandle(mapRef, () => ({
    fit: () => {
      fly();
    },
    zoomTo: (ids) => {
      fly(ids);
    },
    show: (id) => {
      if (!isSeen(id)) fly([id]);
    },
    focus: () => surface.current?.focus({ preventScroll: true }),
  }));
  const zoomBy = (by: number) => {
    map?.easeTo({ zoom: map.getZoom() + by, duration: FLIGHT });
  };
  const zoomTo = (zoom: number) => {
    map?.easeTo({ zoom, duration: FLIGHT });
  };

  // --- Choosing ------------------------------------------------------------

  /** Looks at the first of the shapes under a click, or at none. */
  const look = ([id, ...also]: readonly string[]) => {
    // Where the page has nothing to say about it, its name still shows.
    if (!onSelectedIdsChange) setStepped(id);
    else if (id !== undefined) onSelectedIdsChange([id], also);
    else if (selectedIds.length > 0) onSelectedIdsChange([], []);
  };
  /** The last click that chose, so that a double-click counts once. */
  const last = useRef({ at: -Infinity, x: 0, y: 0 });
  const chooseAt = (at: { x: number; y: number }, [id]: readonly string[]) => {
    const now = performance.now();
    const { at: before, x, y } = last.current;
    const isSecond =
      now - before < DOUBLE.within &&
      Math.hypot(at.x - x, at.y - y) < DOUBLE.near;
    last.current = isSecond
      ? { at: -Infinity, x: 0, y: 0 }
      : { at: now, x: at.x, y: at.y };
    if (!isSecond && id !== undefined) tools?.onChoose(id);
  };
  // A double-click zooms where it changes nothing.
  useEffect(() => {
    if (!map || !isChoosing) return;
    map.doubleClickZoom.disable();
    return () => {
      map.doubleClickZoom.enable();
    };
  }, [map, isChoosing]);

  const sweep = ({ from, to }: Marquee, how: "add" | "remove") => {
    if (!map) return;
    const [a, b] = [
      map.unproject([from.x, from.y]),
      map.unproject([to.x, to.y]),
    ];
    tools?.onSweep(
      {
        west: Math.min(a.lng, b.lng),
        south: Math.min(a.lat, b.lat),
        east: Math.max(a.lng, b.lng),
        north: Math.max(a.lat, b.lat),
        leftOut: layers.leftOut,
      },
      how,
    );
  };

  /** Whether a drag draws an area instead of moving the map. */
  const sweeps = useRef((shift: boolean): boolean => shift);
  useEffect(() => {
    sweeps.current = (shift) => tools !== undefined && (isChoosing || shift);
  });
  useEffect(() => {
    if (!map) return;
    // MapLibre asks here before it moves the map. A second finger always may.
    const onMouse = (e: {
      originalEvent: MouseEvent;
      preventDefault(): void;
    }) => {
      if (
        e.originalEvent.button === 0 &&
        sweeps.current(e.originalEvent.shiftKey)
      )
        e.preventDefault();
    };
    const onTouch = (e: {
      originalEvent: TouchEvent;
      preventDefault(): void;
    }) => {
      if (e.originalEvent.touches.length === 1 && sweeps.current(false))
        e.preventDefault();
    };
    map.on("mousedown", onMouse);
    map.on("touchstart", onTouch);
    return () => {
      map.off("mousedown", onMouse);
      map.off("touchstart", onTouch);
    };
  }, [map]);

  const place = (event: { clientX: number; clientY: number }) => {
    const box = host.current?.getBoundingClientRect();
    return {
      x: event.clientX - (box?.left ?? 0),
      y: event.clientY - (box?.top ?? 0),
    };
  };
  const reach = looks ? ASKED : REACH;
  const under = (at: { x: number; y: number }, pointerType: string) =>
    map
      ? shapesUnder(
          map,
          at,
          byId,
          pointerType in reach
            ? reach[pointerType as keyof typeof reach]
            : reach.mouse,
        )
      : [];

  const letGo = () => {
    press.current = null;
    setMarquee(undefined);
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    pointers.current.add(event.pointerId);
    setStepped(undefined);
    // Two fingers move the map, whatever the first had started.
    if (event.button !== 0 || pointers.current.size > 1) {
      moving.cancel();
      letGo();
      return;
    }
    if (moving.onPointerDown(event)) {
      setHovered(undefined);
      return;
    }
    const at = place(event);
    const touch = event.pointerType === "touch";
    press.current = {
      id: event.pointerId,
      ...at,
      touch,
      sweeping: sweeps.current(event.shiftKey),
      moved: false,
    };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (moving.onPointerMove(event)) return;
    const at = place(event);
    const now = press.current;
    if (!now) {
      if (event.pointerType !== "touch" && event.buttons === 0)
        setHovered(under(at, event.pointerType)[0]);
      return;
    }
    if (now.id !== event.pointerId) return;
    if (!now.moved) {
      const slack = now.touch ? 2 * POINT : POINT;
      if (Math.hypot(at.x - now.x, at.y - now.y) < slack) return;
      now.moved = true;
      setHovered(undefined);
      if (now.sweeping) event.currentTarget.setPointerCapture(event.pointerId);
    }
    if (now.sweeping) setMarquee({ from: { x: now.x, y: now.y }, to: at });
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    if (moving.onPointerUp(event)) return;
    const now = press.current;
    if (now?.id !== event.pointerId) return;
    const hits = now.moved ? [] : under(now, event.pointerType);
    if (now.moved) {
      if (now.sweeping && marquee)
        sweep(marquee, event.altKey ? "remove" : "add");
    } else if (isChoosing) chooseAt(now, hits);
    else look(hits);
    letGo();
  };

  // --- The keyboard --------------------------------------------------------

  const step = (by: 1 | -1) => {
    if (!map) return;
    const { lng, lat } = map.getCenter();
    const order = visible
      .filter((s) => layers.leftOut || s.use !== "left-out")
      .map((s) => ({ s, far: distance([lng, lat], anchorOf(s.geometry)) }))
      .sort((a, b) => a.far - b.far)
      .map(({ s }) => s);
    const from = order.findIndex((s) => s.id === stepped);
    const next =
      order[
        from === -1
          ? by === 1
            ? 0
            : order.length - 1
          : (from + by + order.length) % order.length
      ];
    if (!next) return;
    setStepped(next.id);
    setSaid(describeShape(next, words.say));
  };

  const escape = (): boolean => {
    if (moving.cancel()) return true;
    if (marquee) letGo();
    else if (isChoosing) tools.onChange(false);
    else if (stepped) setStepped(undefined);
    else if (selectedIds.length > 0 && onSelectedIdsChange)
      onSelectedIdsChange([], []);
    else return false;
    return true;
  };

  const act = (event: KeyboardEvent): boolean => {
    if (!map) return false;
    if (drawing) {
      if (draw.onKey(event)) return true;
      if (!DRAWING_KEYS.has(event.key.toLowerCase())) return false;
    }
    const { clientWidth: width, clientHeight: height } = map.getContainer();
    const pan = (x: number, y: number) => {
      map.panBy([(x * width) / 4, (y * height) / 4], { duration: FLIGHT });
    };
    switch (event.key.length === 1 ? event.key.toLowerCase() : event.key) {
      case "ArrowLeft":
        pan(-1, 0);
        return true;
      case "ArrowRight":
        pan(1, 0);
        return true;
      case "ArrowUp":
        pan(0, -1);
        return true;
      case "ArrowDown":
        pan(0, 1);
        return true;
      case "+":
      case "=":
        zoomBy(1);
        return true;
      case "-":
      case "_":
      case "−":
        zoomBy(-1);
        return true;
      case "f":
        fly();
        return true;
      case "z":
        if (selectedIds.length > 0) fly(selectedIds);
        return selectedIds.length > 0;
      case "[":
        step(-1);
        return true;
      case "]":
        step(1);
        return true;
      case "Enter":
        if (stepped === undefined) return false;
        if (isChoosing) tools.onChoose(stepped);
        else look([stepped]);
        return true;
      case "s":
        if (!tools) return false;
        tools.onChange(true);
        return true;
      case "h":
        if (!tools) return false;
        tools.onChange(false);
        return true;
      case "Escape":
        return escape();
      default:
        return false;
    }
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (act(event)) event.preventDefault();
  };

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
        aria-busy={map === null || ready !== map}
        // One tab stop, with keys of its own: a map is worked, not read.
        tabIndex={0}
        onKeyDown={onKeyDown}
        {...(drawing
          ? {
              ...draw.handlers,
              // The point can be dragged while its new place is asked for.
              onPointerDown: (event) => {
                if (!moving.onPointerDown(event))
                  draw.handlers.onPointerDown(event);
              },
              onPointerMove: (event) => {
                if (!moving.onPointerMove(event))
                  draw.handlers.onPointerMove(event);
              },
              onPointerUp: (event) => {
                if (!moving.onPointerUp(event))
                  draw.handlers.onPointerUp(event);
              },
              onPointerCancel: (event) => {
                moving.cancel();
                draw.handlers.onPointerCancel(event);
              },
              onMouseDown: (event) => {
                drew.current = true;
                draw.handlers.onMouseDown(event);
              },
            }
          : {
              onMouseDown: (event) => {
                // The drawing ended with the first click: the second is not a choice.
                if (event.detail > 1 && drew.current) letGo();
                else drew.current = false;
              },
              onPointerDown,
              onPointerMove,
              onPointerUp,
              onPointerCancel: (event) => {
                pointers.current.delete(event.pointerId);
                moving.cancel();
                letGo();
              },
              onPointerLeave: () => {
                setHovered(undefined);
              },
            })}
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
