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
import { Check, ChevronDown, Folder, FolderOpen, Search } from "lucide-react";
import { component } from "@rensaar/tokens";
import {
  Button,
  Checkbox,
  cn,
  EmptyState,
  Icon,
  SearchInput,
} from "@rensaar/ui";
import { formatCount } from "../../lib/count";
import { fill, plural } from "../../lib/words";
import type { SiteShape } from "../site-map";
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

export interface ShapeListProps
  extends
    Omit<ComponentPropsWithRef<"section">, "children" | "title">,
    ShapeChoosing {
  words: ShapeListWords;
  /** Every shape, in the file's order. Keep the same array while it is the same. */
  shapes: readonly SiteShape[];
  /** Made of shapes in the file, such as an outline joined from lines. They come first. */
  made?: readonly SiteShape[];
  /** The ones that are ticked. */
  selectedIds: readonly string[];
  onSelectedIdsChange: (ids: string[]) => void;
  /** The one that the person looks at, here or on the map. Its row comes into view. */
  lookedAtId?: string;
  onLook: (id: string) => void;
  /** What stands above the search, such as the step's heading. */
  summary?: ReactNode;
  /** The list's heading, such as "Shapes". */
  title: string;
}

/** What the list says of each shape. */
export interface ShapeChoosing {
  /** A row's note: "31.2 ha". */
  noteOf?: (shape: SiteShape) => string | undefined;
  /** What a shape is already, such as "Water body". It has a check in place of its tick. */
  settledAs?: (shape: SiteShape) => string | undefined;
  /** Whether a shape can be ticked. One that cannot has no box. Without this, each can. */
  canTick?: (shape: SiteShape) => boolean;
  /** What a settled shape still lacks: "No type". */
  missing?: (shape: SiteShape) => string | undefined;
}

const NONE: readonly SiteShape[] = [];
const ROW = Number.parseFloat(component["menu-item-height"]);
/** Rows drawn beyond each end of what is in view. */
const SPARE = 8;
/** Before the list has been measured, enough rows for a tall screen. */
const TALL = 960;

const isBox = (event: MouseEvent) =>
  event.target instanceof Element &&
  event.target.closest("[data-part=check]") !== null;

/**
 * Every shape of a draft, in the file's folders, to choose several from. A row
 * has 2 parts: its tick chooses the shape or the whole folder, and its name
 * looks at the shape, or opens the folder. The folders start closed. It is the
 * way in by keyboard and screen reader. Only the rows in view exist, so
 * thousands cost what a few dozen do. One tab stop: arrow keys move, open and
 * close; Space ticks, and Enter does what a click on the name does.
 */
export function ShapeList({
  words,
  shapes,
  made = NONE,
  selectedIds,
  onSelectedIdsChange,
  lookedAtId,
  onLook,
  noteOf,
  settledAs,
  canTick,
  missing,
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
  const [closed, setClosed] = useState<ReadonlySet<string>>(
    () => new Set(countByFolder(shapes).keys()),
  );
  const [visited, setVisited] = useState<string>();
  const anchor = useRef<string>(undefined);
  const { list } = words;
  const q = query.trim().toLowerCase();
  // A search opens every folder it finds something in.
  const searching = q !== "";
  const [shownMade, shownInFile] = useMemo(
    () =>
      q === ""
        ? [made, shapes]
        : [made, shapes].map((all) =>
            all.filter((shape) => shape.name.toLowerCase().includes(q)),
          ),
    [made, shapes, q],
  ) as [readonly SiteShape[], readonly SiteShape[]];
  const shown = useMemo(
    () => [...shownMade, ...shownInFile],
    [shownMade, shownInFile],
  );
  const totals = useMemo(() => countByFolder(shapes), [shapes]);
  const top = useMemo(
    () => treeOf(shownInFile, shownMade),
    [shownInFile, shownMade],
  );
  const rows = useMemo(
    () => rowsOf(top, (key) => searching || !closed.has(key)),
    [top, closed, searching],
  );
  const places = useMemo(
    () => new Map(rows.map((row, i) => [row.key, i])),
    [rows],
  );

  const selected = useMemo(() => new Set(selectedIds), [selectedIds]);
  const picked = useMemo(
    () => countByFolder(shown.filter((s) => selected.has(s.id))),
    [shown, selected],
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

  const stopKey = [visited, lookedAtId].find(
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

  // What is looked at on the map comes into view here, its folders opened.
  const [revealed, setRevealed] = useState<string>();
  if (revealed !== lookedAtId) {
    setRevealed(lookedAtId);
    const shape = shapes.find((s) => s.id === lookedAtId);
    const shut = shape ? foldersOf(shape).filter((key) => closed.has(key)) : [];
    if (shut.length > 0)
      setClosed(new Set([...closed].filter((key) => !shut.includes(key))));
  }
  const revealLatest = useRef<() => void>(undefined);
  useEffect(() => {
    revealLatest.current = () => {
      if (lookedAtId === undefined) return;
      const at = places.get(lookedAtId);
      if (at !== undefined) reveal(at);
    };
  });
  useEffect(() => {
    if (sized) revealLatest.current?.();
  }, [lookedAtId, sized]);

  // --- Selecting -----------------------------------------------------------

  const fixed = useMemo(
    () =>
      new Set(
        shapes
          .filter((s) => settledAs?.(s) !== undefined || canTick?.(s) === false)
          .map((s) => s.id),
      ),
    [shapes, settledAs, canTick],
  );
  const free = (id: string) => !fixed.has(id);
  /** How many of a folder's shapes can be ticked: it is full without the settled ones. */
  const room = (ids: readonly string[]) =>
    fixed.size === 0 ? ids.length : ids.filter(free).length;
  const select = (chosenIds: Iterable<string>) => {
    onSelectedIdsChange([...chosenIds].filter(free));
  };
  /** Ticks one row, or a folder's every shape that the list shows. */
  const tick = (row: ListRow) => {
    const ids = (row.kind === "shape" ? [row.shape.id] : row.ids).filter(free);
    if (ids.length === 0) return;
    const next = new Set(selected);
    const off = ids.every((id) => next.has(id));
    for (const id of ids)
      if (off) next.delete(id);
      else next.add(id);
    anchor.current = row.key;
    select(next);
  };
  /** Adds every shape between the last one used and this one. */
  const extend = (row: ListRow) => {
    const start = places.get(anchor.current ?? row.key);
    const end = places.get(row.key);
    if (start === undefined || end === undefined) return;
    const next = new Set(selected);
    for (const between of rows.slice(
      Math.min(start, end),
      Math.max(start, end) + 1,
    ))
      if (between.kind === "shape") next.add(between.shape.id);
    select(next);
  };
  const toggle = (key: string) => {
    if (searching) return;
    const next = new Set(closed);
    if (!next.delete(key)) next.add(key);
    setClosed(next);
  };
  const open = (row: ListRow) => {
    if (row.kind === "folder") toggle(row.key);
    else onLook(row.shape.id);
  };

  function handleClick(event: MouseEvent<HTMLElement>, row: ListRow) {
    setVisited(row.key);
    // A click on the checkbox leaves the keyboard on its row.
    event.currentTarget.focus({ preventScroll: true });
    if (event.shiftKey) extend(row);
    else if (isBox(event) || event.metaKey || event.ctrlKey) tick(row);
    else open(row);
  }

  function handleKeys(event: KeyboardEvent<HTMLDivElement>, row: ListRow) {
    const at = places.get(row.key) ?? 0;
    const act = () => {
      if (event.metaKey || event.ctrlKey) {
        if (event.key.toLowerCase() !== "a") return false;
        select(shown.map((shape) => shape.id));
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
          if (row.kind === "folder" && row.open && !searching) toggle(row.key);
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
          tick(row);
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
  const said = fill(
    plural(shown.length, list.search[starts ? "starts" : "holds"][kind]),
    { text: query.trim() },
  );

  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        "flex min-h-0 min-w-0 flex-col bg-surface font-sans text-md text-default",
        className,
      )}
      {...props}
    >
      <h2 id={titleId} className="sr-only">
        {title}
      </h2>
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
          {searching && shown.length > 0 ? (
            <div className="flex items-center gap-2 px-3 pt-2 text-sm text-muted">
              <span role="status" className="min-w-0 flex-1">
                {said}
              </span>
              <Button
                variant="link"
                size="sm"
                onClick={() => {
                  select(shown.map((shape) => shape.id));
                }}
              >
                {fill(list.selectAll, { count: formatCount(shown.length) })}
              </Button>
            </div>
          ) : null}
        </div>
        {nothing ? (
          searching ? (
            <EmptyState
              icon={Search}
              title={
                <span role="status">
                  {fill(list.search.none.title, { text: query.trim() })}
                </span>
              }
              description={list.search.none.body}
              action={
                <Button
                  size="sm"
                  onClick={() => {
                    setQuery("");
                    search.current?.focus();
                  }}
                >
                  {list.search.none.clear}
                </Button>
              }
            />
          ) : (
            <p role="status" className="px-4 py-2 text-sm text-muted">
              {list.empty}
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
                      "absolute inset-x-0 isolate flex h-touch cursor-default items-center gap-2 rounded-xs pr-1 pl-depth select-none focus-visible:focus-inside pointer-coarse:gap-3 pointer-coarse:pr-0",
                      row.kind === "shape" && row.shape.id === lookedAtId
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
    </section>
  );

  function stateOf(row: ListRow) {
    if (row.kind === "shape")
      return {
        // A row's name starts with the words on it.
        "aria-label": [
          row.shape.name,
          settledAs?.(row.shape) ?? noteOf?.(row.shape),
          settledAs?.(row.shape) && missing?.(row.shape),
        ]
          .filter(Boolean)
          .join(", "),
        "aria-selected": selected.has(row.shape.id),
        "aria-current": row.shape.id === lookedAtId || undefined,
      };
    const on = picked.get(row.key) ?? 0;
    const most = room(row.ids);
    return {
      "aria-label": fill(list.label, { title: row.name, count: amountIn(row) }),
      "aria-expanded": row.open,
      "aria-checked":
        on === 0 ? false : on === most ? true : ("mixed" as const),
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
        <RowCheckbox
          label={fill(list.selectFolder, { name: row.name })}
          checked={on > 0 && on === most}
          indeterminate={on > 0 && on < most}
        />
        <Icon icon={row.open ? FolderOpen : Folder} />
        <span className="min-w-0 flex-1 truncate font-semibold text-strong">
          {row.name}
        </span>{" "}
        <span className="text-xs text-muted tabular-nums">{amountIn(row)}</span>
      </>
    );
  }

  function shapeContent({ shape }: ShapeRow) {
    const is = settledAs?.(shape);
    const lacks = is === undefined ? undefined : missing?.(shape);
    const note = is === undefined ? noteOf?.(shape) : undefined;
    return (
      <>
        <span className="size-icon-md shrink-0" />
        {is === undefined && !free(shape.id) ? (
          // Its name stays in line with the others.
          <span className="size-icon-md shrink-0" />
        ) : is === undefined ? (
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
