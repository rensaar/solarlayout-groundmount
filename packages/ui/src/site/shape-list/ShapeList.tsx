"use client";

import {
  type ComponentPropsWithRef,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  Search,
} from "lucide-react";
import { component } from "@rensaar/tokens";
import {
  Button,
  Checkbox,
  cn,
  EmptyState,
  Icon,
  RemoveButton,
  SearchInput,
  Segment,
  SegmentedControl,
  Skeleton,
} from "@rensaar/ui";
import { formatCount } from "../../lib/count";
import { fill, plural } from "../../lib/words";
import type { Readiness } from "../import-summary";
import {
  type MarkerKind,
  MapSwatch,
  type MapSwatchOf,
  type ShapeUse,
  type SiteMapPick,
  type SiteMapView,
  type SiteShape,
} from "../site-map";
import { statusesOf } from "../site-map/map-data";
import { MARKERS } from "../site-map/map-icons";
import { ShapeBulkBar } from "./ShapeBulkBar";
import {
  buttonOf,
  FILTER_KEYS,
  FILTERS,
  isUseFilter,
  passes,
  readinessCount,
  type ShapeFilter,
} from "./shape-filter";
import {
  countByFolder,
  type FolderRow,
  foldersOf,
  type ListRow,
  rowsOf,
  type ShapeRow,
  treeOf,
} from "./shape-rows";
import type { ShapeListWords } from "./words";

export interface ShapeListProps extends Omit<
  ComponentPropsWithRef<"section">,
  "children" | "title"
> {
  words: ShapeListWords;
  /** Every shape, in the file's order. Keep the same array while it is the same. */
  shapes: readonly SiteShape[];
  selectedIds: readonly string[];
  /** `many` is true when a checkbox or a range was used: on a phone, call the map's `startSelecting`. */
  onSelectedIdsChange: (ids: string[], many: boolean) => void;
  /** Fly the map to a shape: a click on its row, or Enter. */
  onShow?: (id: string) => void;
  /** P, O, L and the bulk bar mark these shapes. Leave it out where people only look. */
  onMark?: (ids: string[], use: ShapeUse) => void;
  /** Joins the selected points into a plot, in the file's order. */
  onJoin?: (ids: string[]) => void;
  /** The fewest points that can be joined, from the API. Without it, joining is not offered. */
  fewestPointsToJoin?: number;
  /** What is listed, when a link such as the import summary's can change it. */
  filter?: ShapeFilter;
  /** Fetch the shapes behind "to-resolve" or a narrower filter, then pass them as `filteredIds`. */
  onFilterChange?: (filter: ShapeFilter) => void;
  /**
   * The shapes the app's API found for "to-resolve" or a narrower filter, by
   * id. Leave it out while they load: the list shows placeholder rows.
   */
  filteredIds?: readonly string[];
  /** What the API says about confirming: the counts of To resolve and the narrower filters. */
  readiness?: Readiness;
  /** For the "inside-plot" filter: the plot it is about, and the API's count of what is inside. */
  insidePlot?: { name: string; count: number };
  /** What the flags say: problems, or in Changes what is new. Default "use". */
  view?: SiteMapView;
  /** Choosing a shape as the answer to something, here or on the map. */
  pick?: SiteMapPick;
  /**
   * Choosing several shapes as the answer to something: a click ticks a row,
   * and the list offers nothing else. Each row has a note below its name, and
   * the folders start closed.
   */
  choosing?: ShapeChoosing;
  /** What stands above the search, such as the import summary. */
  summary?: ReactNode;
  /** The list's heading, such as "Shapes". */
  title: string;
}

export interface ShapeChoosing {
  /** A row's note: "31.2 ha". */
  noteOf?: (shape: SiteShape) => string | undefined;
  /** What a shape is already, such as "Water body". It has a check, and cannot be ticked. */
  settledAs?: (shape: SiteShape) => string | undefined;
  /** What a settled shape still lacks: "No height". */
  missing?: (shape: SiteShape) => string | undefined;
  /** Opens a settled shape. Undefined for 1 that does not open. */
  onOpen?: (shape: SiteShape) => (() => void) | undefined;
  /** Lists only these shapes, with their folders open. */
  only?: (shape: SiteShape) => boolean;
}

const ROW = Number.parseFloat(component["menu-item-height"]);
/** Rows drawn beyond each end of what is in view. */
const SPARE = 8;
/** Before the list has been measured, enough rows for a tall screen. */
const TALL = 960;

const FLAG: Record<(typeof MARKERS)[MarkerKind]["tone"], string> = {
  danger: "bg-danger-subtle text-danger",
  warning: "bg-warning-subtle text-warning",
  success: "bg-success-subtle text-success",
  neutral: "bg-muted text-muted",
};

/** Everything a row flags: its problems, or in Changes what happened to it. */
function flagsOf(shape: SiteShape, view: SiteMapView): MarkerKind[] {
  const change = shape.change === "unchanged" ? undefined : shape.change;
  if (view === "changes") return change ? [change] : [];
  return [
    ...statusesOf(shape),
    ...(change === "match" ? (["match"] as const) : []),
  ];
}

/** As the map draws it: a point obstacle is its type's marker. */
const swatchOf = ({ use, geometry, obstacleType }: SiteShape): MapSwatchOf =>
  use === "obstacle" && geometry.type === "Point" && obstacleType
    ? { obstacle: obstacleType }
    : { use, form: geometry.type };

const isBox = (event: MouseEvent) =>
  event.target instanceof Element &&
  event.target.closest("[data-part=check]") !== null;

/**
 * Every shape of a draft, in the file's folders: the way in by keyboard and
 * screen reader, and the way to select whole folders. Only the rows in view
 * exist, so thousands cost what a few dozen do. One tab stop: arrow keys move,
 * open and close; Space ticks; Enter selects and shows; P, O and L mark.
 */
export function ShapeList({
  words,
  shapes,
  selectedIds,
  onSelectedIdsChange,
  onShow,
  onMark,
  onJoin,
  fewestPointsToJoin,
  filter: filterProp,
  onFilterChange,
  filteredIds,
  readiness,
  insidePlot,
  view = "use",
  pick,
  choosing,
  summary,
  title,
  className,
  ...props
}: ShapeListProps) {
  const titleId = useId();
  const scroller = useRef<HTMLDivElement>(null);
  const tools = useRef<HTMLDivElement>(null);
  const tree = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState("");
  const [ownFilter, setOwnFilter] = useState<ShapeFilter>("all");
  const filter = filterProp ?? ownFilter;
  const setFilter = (next: ShapeFilter) => {
    setOwnFilter(next);
    onFilterChange?.(next);
  };
  const [closed, setClosed] = useState<ReadonlySet<string>>(
    () => new Set(choosing ? countByFolder(shapes).keys() : []),
  );
  const [visited, setVisited] = useState<string>();
  const anchor = useRef<string>(undefined);
  /** A single shape shows its tick only when ticking is how it was chosen. */
  const [ticking, setTicking] = useState(false);

  const { list, shape: shapeWords } = words;
  const q = query.trim().toLowerCase();
  const only = choosing?.only;
  const narrowed = q !== "" || filter !== "all" || only !== undefined;
  // The app's API knows which shapes are behind a blocker or a notice.
  const theirs = !isUseFilter(filter);
  const loading = theirs && filteredIds === undefined;
  const found = useMemo(() => new Set(filteredIds), [filteredIds]);
  const shown = useMemo(
    () =>
      narrowed
        ? shapes.filter(
            (shape) =>
              (isUseFilter(filter)
                ? passes(shape, filter)
                : found.has(shape.id)) &&
              (only?.(shape) ?? true) &&
              shape.name.toLowerCase().includes(q),
          )
        : shapes,
    [shapes, filter, found, only, q, narrowed],
  );
  // Rows that have loaded win over the count the summary gave.
  const listed = useMemo(
    () =>
      theirs && !loading
        ? shapes.filter((shape) => found.has(shape.id)).length
        : undefined,
    [shapes, found, theirs, loading],
  );
  const counts = useMemo(
    () =>
      FILTERS.map((value) =>
        value === "to-resolve"
          ? filter === "to-resolve" && listed !== undefined
            ? listed
            : readinessCount(readiness, value)
          : shapes.filter((shape) => passes(shape, value)).length,
      ),
    [shapes, readiness, filter, listed],
  );
  const narrow = theirs && filter !== "to-resolve" ? filter : undefined;
  const narrowCount = narrow
    ? (listed ??
      (narrow === "inside-plot"
        ? insidePlot?.count
        : readinessCount(readiness, narrow)) ??
      0)
    : 0;
  const totals = useMemo(() => countByFolder(shapes), [shapes]);
  const top = useMemo(() => treeOf(shown), [shown]);
  // A search opens every folder it finds something in.
  const searching = q !== "";
  const opened = searching || only !== undefined;
  const rows = useMemo(
    () => rowsOf(top, (key) => opened || !closed.has(key)),
    [top, closed, opened],
  );
  const places = useMemo(
    () => new Map(rows.map((row, i) => [row.key, i])),
    [rows],
  );

  const selected = useMemo(() => new Set(selectedIds), [selectedIds]);
  const chosen = useMemo(
    () => shapes.filter((shape) => selected.has(shape.id)),
    [shapes, selected],
  );
  const ticks =
    choosing !== undefined ||
    selectedIds.length > 1 ||
    (ticking && selectedIds.length === 1);
  const settled = (shape: SiteShape) => choosing?.settledAs?.(shape);
  const picked = useMemo(
    () => countByFolder(ticks ? shown.filter((s) => selected.has(s.id)) : []),
    [shown, selected, ticks],
  );

  const nothing = rows.length === 0;

  // --- The window on the rows ----------------------------------------------

  const [scrolled, setScrolled] = useState({ top: 0, height: TALL });
  const [rowHeight, setRowHeight] = useState(ROW);
  // Behind another tab, or before its column has a width, nothing can be measured.
  const [sized, setSized] = useState(false);
  useLayoutEffect(() => {
    const box = scroller.current;
    const list = tree.current;
    if (!box || !list) return;
    const measure = () => {
      setSized(box.clientWidth > 0);
      // Fingers get taller rows.
      const row = list.querySelector<HTMLElement>("[role=treeitem]");
      if (row && row.offsetHeight > 0) setRowHeight(row.offsetHeight);
      const next = {
        top:
          list.getBoundingClientRect().top -
          box.getBoundingClientRect().top -
          box.clientTop,
        height: box.clientHeight || TALL,
      };
      setScrolled((now) =>
        now.top === next.top && now.height === next.height ? now : next,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    for (const part of box.children) observer.observe(part);
    box.addEventListener("scroll", measure, { passive: true });
    return () => {
      observer.disconnect();
      box.removeEventListener("scroll", measure);
    };
    // The tree comes and goes with what it finds.
  }, [nothing]);

  const stopKey = [visited, ...selectedIds.slice(0, 1)].find(
    (key) => key !== undefined && places.has(key),
  );
  const stopAt = (stopKey === undefined ? 0 : places.get(stopKey)) ?? 0;
  const from = Math.max(0, Math.floor(-scrolled.top / rowHeight) - SPARE);
  const to = Math.min(
    rows.length,
    Math.ceil((scrolled.height - scrolled.top) / rowHeight) + SPARE,
  );
  const drawn: number[] = [];
  for (let i = from; i < to; i += 1) drawn.push(i);
  // The row with the keyboard's focus stays, wherever the list is scrolled to.
  if (stopAt < from && rows.length > 0) drawn.unshift(stopAt);
  else if (stopAt >= to && rows.length > 0) drawn.push(stopAt);

  /** Scrolls a row clear of the search, which stays at the top. */
  const reveal = (at: number) => {
    const box = scroller.current;
    const list = tree.current;
    if (!box || !list) return;
    const start =
      list.getBoundingClientRect().top - box.getBoundingClientRect().top;
    const above = tools.current?.offsetHeight ?? 0;
    const rowTop = start + at * rowHeight;
    if (rowTop < above) box.scrollTop -= above - rowTop;
    else if (rowTop + rowHeight > box.clientHeight)
      box.scrollTop += rowTop + rowHeight - box.clientHeight;
  };

  const wanted = useRef(false);
  const goTo = (key: string | undefined) => {
    const at = key === undefined ? undefined : places.get(key);
    if (key === undefined || at === undefined) return;
    wanted.current = true;
    setVisited(key);
    reveal(at);
    // Already the tab stop: nothing will render, so focus it now.
    if (at === stopAt) focusStop();
  };
  const focusStop = () => {
    wanted.current = false;
    tree.current
      ?.querySelector<HTMLElement>("[role=treeitem][tabindex='0']")
      ?.focus({ preventScroll: true });
  };
  useLayoutEffect(() => {
    if (wanted.current) focusStop();
  }, [visited]);

  // What is selected on the map comes into view here, its folders opened.
  const latest = selectedIds.at(-1);
  const [revealed, setRevealed] = useState(latest);
  /** The last one selected here, where it is in view already. */
  const [mine, setMine] = useState<string>();
  if (revealed !== latest) {
    setRevealed(latest);
    const shape =
      latest === mine ? undefined : shapes.find((s) => s.id === latest);
    const shut = shape ? foldersOf(shape).filter((key) => closed.has(key)) : [];
    if (shut.length > 0)
      setClosed(new Set([...closed].filter((key) => !shut.includes(key))));
  }
  const revealLatest = useRef<() => void>(undefined);
  useEffect(() => {
    revealLatest.current = () => {
      if (latest === undefined || latest === mine) return;
      const at = places.get(latest);
      if (at !== undefined) reveal(at);
    };
  });
  useEffect(() => {
    if (sized) revealLatest.current?.();
  }, [latest, sized]);

  // --- Selecting -----------------------------------------------------------

  const fixed = useMemo(
    () =>
      new Set(
        choosing?.settledAs
          ? shapes.filter((s) => choosing.settledAs?.(s)).map((s) => s.id)
          : [],
      ),
    [shapes, choosing],
  );
  const free = (id: string) => !fixed.has(id);
  /** How many of a folder's shapes can be ticked: it is full without the settled ones. */
  const room = (ids: readonly string[]) =>
    fixed.size === 0 ? ids.length : ids.filter(free).length;
  const select = (chosenIds: Iterable<string>, many: boolean) => {
    const ids = [...chosenIds].filter(free);
    setTicking(many);
    setMine(ids.at(-1));
    onSelectedIdsChange(ids, many);
  };
  /** Ticks one row, or a folder's every shape that the list shows. */
  const tick = (row: ListRow) => {
    const ids = (row.kind === "shape" ? [row.shape.id] : row.ids).filter(free);
    if (ids.length === 0) return;
    const next = new Set(selected);
    const off = ids.every((id) => next.has(id)) && (ticks || ids.length > 1);
    for (const id of ids)
      if (off) next.delete(id);
      else next.add(id);
    anchor.current = row.key;
    select(next, true);
  };
  /** Adds every shape between the last one used and this one. */
  const extend = (row: ListRow) => {
    const start = places.get(anchor.current ?? latest ?? row.key);
    const end = places.get(row.key);
    if (start === undefined || end === undefined) return;
    const next = new Set(selected);
    for (const between of rows.slice(
      Math.min(start, end),
      Math.max(start, end) + 1,
    ))
      if (between.kind === "shape") next.add(between.shape.id);
    select(next, true);
  };
  const toggle = (key: string) => {
    if (opened) return;
    const next = new Set(closed);
    if (!next.delete(key)) next.add(key);
    setClosed(next);
  };
  const open = (row: ListRow) => {
    if (row.kind === "folder") {
      toggle(row.key);
      return;
    }
    const { shape } = row;
    if (choosing) {
      const openIt = settled(shape) && choosing.onOpen?.(shape);
      if (openIt) openIt();
      else tick(row);
      return;
    }
    if (pick) {
      if (pick.canPick?.(shape) ?? true) pick.onPick(shape.id);
      return;
    }
    anchor.current = row.key;
    select([shape.id], false);
    onShow?.(shape.id);
  };
  const mark = (row: ListRow, use: ShapeUse) => {
    if (!onMark || pick) return false;
    const ids = row.kind === "shape" ? [row.shape.id] : row.ids;
    // A row outside the selection is marked alone.
    onMark(ids.some((id) => selected.has(id)) ? [...selectedIds] : ids, use);
    return true;
  };

  function handleClick(event: MouseEvent<HTMLElement>, row: ListRow) {
    setVisited(row.key);
    // A click on the checkbox leaves the keyboard on its row.
    event.currentTarget.focus({ preventScroll: true });
    if (pick) open(row);
    else if (event.shiftKey) extend(row);
    else if (isBox(event) || event.metaKey || event.ctrlKey) tick(row);
    else open(row);
  }

  function handleKeys(event: KeyboardEvent<HTMLDivElement>, row: ListRow) {
    const at = places.get(row.key) ?? 0;
    const act = () => {
      if (event.metaKey || event.ctrlKey) {
        if (event.key.toLowerCase() !== "a" || pick) return false;
        select(
          shown.map((shape) => shape.id),
          true,
        );
        return true;
      }
      if (event.altKey) return false;
      switch (event.key) {
        case "ArrowDown":
          goTo(rows[at + 1]?.key);
          return true;
        case "ArrowUp":
          goTo(rows[at - 1]?.key);
          return true;
        case "ArrowRight":
          if (row.kind === "folder" && !row.open) toggle(row.key);
          else if (row.kind === "folder") goTo(rows[at + 1]?.key);
          return true;
        case "ArrowLeft":
          if (row.kind === "folder" && row.open && !opened) toggle(row.key);
          else goTo(row.parent);
          return true;
        case "Home":
          goTo(rows[0]?.key);
          return true;
        case "End":
          goTo(rows.at(-1)?.key);
          return true;
        case "Enter":
          open(row);
          return true;
        case " ":
          if (pick) open(row);
          else tick(row);
          return true;
        case "p":
        case "P":
          return mark(row, "plot");
        case "o":
        case "O":
          return mark(row, "obstacle");
        case "l":
        case "L":
          return mark(row, "left-out");
        case "Escape":
          if (!pick) return false;
          pick.onCancel();
          return true;
        default:
          return false;
      }
    };
    if (act()) event.preventDefault();
  }

  // --- What it says --------------------------------------------------------

  const kind = shown.every((shape) => shape.geometry.type === "Point")
    ? "point"
    : "shape";
  const starts = shown.every((s) => s.name.toLowerCase().startsWith(q));
  const named = words.filter[FILTER_KEYS[filter]];
  const chip = fill(named.chip, { plot: insidePlot?.name ?? "" });
  const said = searching
    ? fill(
        plural(shown.length, list.search[starts ? "starts" : "holds"][kind]),
        {
          text: query.trim(),
        },
      )
    : plural(shown.length, named.found);

  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        "flex min-h-0 min-w-0 flex-col bg-surface font-sans text-md text-default",
        className,
      )}
      {...props}
    >
      <div
        className={cn(
          "flex min-h-control-xl shrink-0 items-center gap-2 border-b border-default pr-2 pl-4 @max-tablet/review:sr-only",
          choosing && "sr-only",
        )}
      >
        <h2 id={titleId} className="flex-1 font-semibold text-strong">
          {title}
        </h2>
      </div>
      <div ref={scroller} className="relative min-h-0 flex-1 overflow-y-auto">
        {summary}
        <div ref={tools} className="sticky top-0 z-1 bg-surface">
          <div className="px-3 py-2">
            <SearchInput
              ref={search}
              size="sm"
              aria-label={list.find}
              placeholder={list.find}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
              }}
            />
          </div>
          {choosing ? null : (
            <div className="scrollbar-none overflow-x-auto px-2 pt-2">
              <SegmentedControl
                label={list.filters}
                hideLabel
                value={buttonOf(filter)}
                onValueChange={(next) => {
                  setFilter(next as ShapeFilter);
                }}
                className="w-max"
              >
                {FILTERS.map((value, i) => {
                  const count = counts[i];
                  return (
                    <Segment
                      key={value}
                      value={value}
                      // The kind a link chose gives way to all of them.
                      onClick={() => {
                        if (value !== filter) setFilter(value);
                      }}
                    >
                      {words.filter[FILTER_KEYS[value]].chip}
                      {count === undefined ? null : (
                        <>
                          {" "}
                          <span className="text-muted tabular-nums">
                            {formatCount(count)}
                          </span>
                        </>
                      )}
                    </Segment>
                  );
                })}
              </SegmentedControl>
            </div>
          )}
          {narrow && !searching ? (
            <div className="flex flex-wrap items-center gap-2 px-3 pt-2">
              <span className="inline-flex h-control-sm max-w-full items-center gap-1 overflow-clip rounded-full bg-surface-raised pl-3 text-sm text-default shadow-button-secondary">
                <span className="truncate">{chip}</span>
                <RemoveButton
                  aria-label={fill(list.removeFilter, { filter: chip })}
                  onClick={() => {
                    setFilter(buttonOf(filter));
                  }}
                  className="mr-1 focus-visible:focus-inside"
                />
              </span>
              <span role="status" className="basis-full text-sm text-muted">
                {plural(narrowCount, named.found)}
              </span>
            </div>
          ) : null}
          {(searching || filter !== "all") &&
          !narrow &&
          !loading &&
          shown.length > 0 ? (
            <div className="flex items-center gap-2 px-3 pt-2 text-sm text-muted">
              <span role="status" className="min-w-0 flex-1">
                {said}
              </span>
              {pick ? null : (
                <Button
                  variant="link"
                  size="sm"
                  onClick={() => {
                    select(
                      shown.map((shape) => shape.id),
                      true,
                    );
                  }}
                >
                  {fill(list.selectAll, { count: formatCount(shown.length) })}
                </Button>
              )}
            </div>
          ) : null}
        </div>
        {loading ? (
          <div
            role="group"
            aria-busy="true"
            aria-label={chip}
            className="grid gap-1 px-4 pt-2 pb-2"
          >
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-menu-item-height" />
            ))}
          </div>
        ) : nothing ? (
          searching ? (
            <EmptyState
              icon={Search}
              title={
                <span role="status">
                  {fill(list.search.none.title, {
                    filter: named.match,
                    text: query.trim(),
                  })}
                </span>
              }
              description={list.search.none.body}
              action={
                <>
                  <Button
                    size="sm"
                    onClick={() => {
                      setQuery("");
                      search.current?.focus();
                    }}
                  >
                    {list.search.none.clear}
                  </Button>
                  {choosing ? null : (
                    <Button
                      size="sm"
                      onClick={() => {
                        setQuery("");
                        setFilter("all");
                        search.current?.focus();
                      }}
                    >
                      {list.search.none.showAll}
                    </Button>
                  )}
                </>
              }
            />
          ) : (
            <p role="status" className="px-4 py-2 text-sm text-muted">
              {named.empty}
            </p>
          )
        ) : (
          <div className="px-2 pt-1 pb-2">
            <div
              ref={tree}
              role="tree"
              aria-label={fill(list.label, {
                title,
                count: formatCount(shown.length),
              })}
              aria-multiselectable="true"
              // How many rows there are is data.
              style={{ height: rows.length * rowHeight }}
              className="relative"
            >
              {drawn.map((at) => {
                const row = rows[at];
                if (!row) return null;
                return (
                  <div
                    key={row.key}
                    role="treeitem"
                    aria-level={row.depth + 1}
                    aria-posinset={row.position}
                    aria-setsize={row.of}
                    {...stateOf(row)}
                    tabIndex={at === stopAt ? 0 : -1}
                    onFocus={() => {
                      setVisited(row.key);
                    }}
                    onClick={(event) => {
                      handleClick(event, row);
                    }}
                    onKeyDown={(event) => {
                      handleKeys(event, row);
                    }}
                    // Where the row sits, down and across, is data.
                    style={
                      {
                        top: at * rowHeight,
                        "--depth": row.depth,
                      } as CSSProperties
                    }
                    className={cn(
                      "absolute inset-x-0 isolate flex h-menu-item-height cursor-default items-center gap-2 rounded-xs pr-1 pl-depth select-none focus-visible:focus-inside pointer-coarse:h-touch pointer-coarse:gap-3 pointer-coarse:pr-0",
                      choosing && "h-touch",
                      row.kind === "shape" && selected.has(row.shape.id)
                        ? "bg-brand-subtle text-strong"
                        : "hover:bg-state-hover",
                    )}
                  >
                    {rowContent(row)}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
      {onMark && !pick && chosen.length > 1 ? (
        // In a phone's sheet the bar is on the map instead.
        <div className="p-2 @max-tablet/review:hidden">
          <ShapeBulkBar
            words={words}
            shapes={chosen}
            onMark={(use) => {
              onMark([...selectedIds], use);
            }}
            onJoin={
              onJoin
                ? () => {
                    onJoin(chosen.map((shape) => shape.id));
                  }
                : undefined
            }
            fewestPointsToJoin={fewestPointsToJoin}
            onClear={() => {
              select([], false);
            }}
          />
        </div>
      ) : null}
    </section>
  );

  /**
   * The pick tag without the shape's name: the map's tag needs the name, and
   * the row shows it already ("Plot 2 · 91%" is "91%" here).
   */
  function rowTag(shape: SiteShape) {
    const tag = pick?.tagOf?.(shape) ?? "";
    return tag.startsWith(shape.name)
      ? tag.slice(shape.name.length).replace(/^[\s·]+/, "")
      : tag;
  }

  function stateOf(row: ListRow) {
    if (row.kind === "shape")
      return {
        // A row's name starts with the words on it.
        "aria-label": (pick
          ? [
              [row.shape.name, rowTag(row.shape)].filter(Boolean).join(" "),
              shapeWords.use[row.shape.use],
            ]
          : choosing
            ? [
                row.shape.name,
                settled(row.shape) ?? choosing.noteOf?.(row.shape),
                settled(row.shape) && choosing.missing?.(row.shape),
              ].filter(Boolean)
            : [
                row.shape.name,
                shapeWords.use[row.shape.use],
                ...flagsOf(row.shape, view).map(
                  (kind) => shapeWords.flag[kind],
                ),
              ]
        ).join(", "),
        "aria-selected": selected.has(row.shape.id),
        "aria-disabled":
          pick?.canPick?.(row.shape) === false ||
          (settled(row.shape) !== undefined &&
            !choosing?.onOpen?.(row.shape)) ||
          undefined,
      };
    const on = picked.get(row.key) ?? 0;
    const most = room(row.ids);
    return {
      "aria-label": fill(list.label, { title: row.name, count: amountIn(row) }),
      "aria-expanded": row.open,
      "aria-checked": pick
        ? undefined
        : on === 0
          ? false
          : on === most
            ? true
            : ("mixed" as const),
    };
  }

  function amountIn(row: FolderRow) {
    const total = formatCount(totals.get(row.key) ?? 0);
    const here = formatCount(row.ids.length);
    return here === total ? total : fill(list.some, { shown: here, total });
  }

  function rowContent(row: ListRow) {
    if (row.kind === "shape") return shapeContent(row);
    const on = picked.get(row.key) ?? 0;
    const most = room(row.ids);
    return (
      <>
        {/* The keyboard uses the arrow keys; this is for a pointer. */}
        <span
          aria-hidden="true"
          title={fill(row.open ? list.collapse : list.expand, {
            name: row.name,
          })}
          onClick={(event) => {
            event.stopPropagation();
            toggle(row.key);
          }}
          // Over the touch area of the checkbox beside it.
          className="z-1 grid size-icon-md shrink-0 cursor-pointer place-items-center rounded-xs text-muted touch-area"
        >
          <Icon
            icon={ChevronDown}
            size="sm"
            className={cn("transition-transform", !row.open && "-rotate-90")}
          />
        </span>
        {pick ? null : (
          <RowCheckbox
            label={fill(list.selectFolder, { name: row.name })}
            checked={on > 0 && on === most}
            indeterminate={on > 0 && on < most}
          />
        )}
        <Icon icon={row.open ? FolderOpen : Folder} />
        <span className="min-w-0 flex-1 truncate font-semibold text-strong">
          {row.name}
        </span>{" "}
        <span className="text-xs text-muted tabular-nums">{amountIn(row)}</span>
      </>
    );
  }

  function choiceContent(shape: SiteShape, choice: ShapeChoosing) {
    const is = settled(shape);
    const lacks = is === undefined ? undefined : choice.missing?.(shape);
    const note = is === undefined ? choice.noteOf?.(shape) : undefined;
    return (
      <>
        <span className="size-icon-md shrink-0" />
        {is === undefined ? (
          <RowCheckbox
            label={fill(list.select, { name: shape.name })}
            checked={selected.has(shape.id)}
          />
        ) : (
          <Icon icon={Check} className="shrink-0 text-success" />
        )}
        <span className="grid min-w-0 flex-1">
          <span className="flex min-w-0 items-baseline gap-2">
            <span className="min-w-0 flex-1 truncate">{shape.name}</span>{" "}
            {lacks && is ? (
              <span className="shrink-0 text-xs text-muted">{is}</span>
            ) : null}
          </span>{" "}
          {lacks ? (
            <span className="truncate text-xs text-warning">{lacks}</span>
          ) : note ? (
            <span className="truncate text-xs text-muted tabular-nums">
              {note}
            </span>
          ) : null}
        </span>{" "}
        {is === undefined || lacks ? null : (
          <span className="shrink-0 pr-1 text-xs text-muted">{is}</span>
        )}
        {is !== undefined && choice.onOpen?.(shape) ? (
          <Icon icon={ChevronRight} className="shrink-0 text-muted" />
        ) : null}
      </>
    );
  }

  function shapeContent({ shape }: ShapeRow) {
    if (choosing) return choiceContent(shape, choosing);
    return (
      <>
        <span className="size-icon-md shrink-0" />
        {pick ? null : (
          <RowCheckbox
            label={fill(list.select, { name: shape.name })}
            checked={ticks && selected.has(shape.id)}
          />
        )}
        <MapSwatch size="sm" of={swatchOf(shape)} />
        <span className="min-w-0 flex-1 truncate">{shape.name}</span>{" "}
        {pick ? (
          <span className="text-xs text-muted tabular-nums">
            {rowTag(shape)}
          </span>
        ) : (
          <span className="inline-flex shrink-0 gap-1">
            {flagsOf(shape, view).map((kind) => (
              <span
                key={kind}
                title={shapeWords.flag[kind]}
                className={cn(
                  "inline-grid size-icon-lg place-items-center rounded-full",
                  FLAG[MARKERS[kind].tone],
                )}
              >
                <Icon icon={MARKERS[kind].icon} size="sm" />
              </span>
            ))}
          </span>
        )}
      </>
    );
  }
}

/**
 * A row's checkbox, for a pointer: the row keeps the keyboard, where Space
 * does the same. The row takes the click, with its Shift, and ticks.
 */
function RowCheckbox({
  label,
  checked,
  indeterminate = false,
}: {
  label: string;
  checked: boolean;
  indeterminate?: boolean;
}) {
  return (
    <span
      data-part="check"
      // The checkbox sits lower to line up with a label's text: here it is centred.
      className="-mt-0.5 flex shrink-0"
      // A click on the label comes again from the input: the row takes that one.
      onClick={(event) => {
        if (!(event.target instanceof HTMLInputElement))
          event.stopPropagation();
      }}
    >
      <Checkbox
        className="touch-area"
        tabIndex={-1}
        checked={checked}
        indeterminate={indeterminate}
        // The browser clears the dash on a click, even when some stay unticked.
        onChange={(event) => {
          event.currentTarget.indeterminate = indeterminate;
        }}
      >
        <span className="sr-only">{label}</span>
      </Checkbox>
    </span>
  );
}
