"use client";

import {
  type ComponentPropsWithRef,
  type ReactNode,
  type Ref,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { LocateFixed, X } from "lucide-react";
import {
  Button,
  cn,
  DescriptionDetails,
  DescriptionItem,
  DescriptionList,
  DescriptionTerm,
  Icon,
  Inspector,
  InspectorHeader,
  Switch,
} from "@rensaar/ui";
import { formatCount } from "../../lib/count";
import { useMergedRefs } from "../../lib/refs";
import { fill, plural } from "../../lib/words";
import { ShapeProblem } from "../shape-details/ShapeProblem";
import { voltageProblem } from "../shape-details/voltage-problem";
import { MapSwatch, type ObstacleType, type SiteShape } from "../site-map";
import { formatArea, formatLength } from "../site-map/describe";
import { OBSTACLES } from "../site-map/map-icons";
import { holesIn, recordOf } from "./record";
import type { SiteSummaryWords } from "./words";

export interface SiteSummaryProps extends Omit<
  ComponentPropsWithRef<"div">,
  "children" | "onSelect"
> {
  words: SiteSummaryWords;
  /** The confirmed site: its plots and its obstacles. */
  shapes: readonly SiteShape[];
  /** The whole site in square metres, with shared land counted once. */
  area: number;
  /**
   * What the plots' areas add up to, in square metres, when some of them share
   * land. The API says whether they do: without it, the area has no note.
   */
  sumOfPlotAreas?: number;
  /** Metres round all the plots together, without the edges they share. */
  outerEdge: number;
  /** The buildable-area preview, and whether the map shows it. */
  buildable?: {
    /** In square metres. */
    area: number;
    shown: boolean;
    onShownChange: (shown: boolean) => void;
  };
  selectedIds?: readonly string[];
  /** A plot or an obstacle was chosen: select it on the map. */
  onSelect?: (id: string) => void;
  /** Clear, or Escape: nothing is selected any more. */
  onClear?: () => void;
  /** Fly the map to what is selected, or to a flagged line. */
  onShow?: (id: string) => void;
  /** Start an edit from the current revision. */
  onEditFacts?: () => void;
}

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className="border-b border-default p-4 last:border-b-0"
    >
      <div className="mb-2 flex items-center gap-2">
        <h2
          id={id}
          className="flex-1 text-sm leading-md font-semibold text-strong"
        >
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** What the confirmed site holds: its area, its plots and its obstacles. */
export function SiteSummary({
  words,
  shapes,
  area,
  sumOfPlotAreas,
  outerEdge,
  buildable,
  selectedIds = [],
  onSelect,
  onClear,
  onShow,
  onEditFacts,
  className,
  ref,
  onKeyDown,
  ...props
}: SiteSummaryProps) {
  const { site } = words;
  const root = useRef<HTMLDivElement>(null);
  const merged = useMergedRefs(root, ref);
  const plots = shapes.filter((shape) => shape.use === "plot");
  const obstacles = shapes.filter((shape) => shape.use === "obstacle");
  const byType = (Object.keys(OBSTACLES) as ObstacleType[])
    .map((type) => ({
      type,
      those: obstacles.filter((o) => o.obstacleType === type),
    }))
    .filter(({ those }) => those.length > 0);
  const toCheck = obstacles.flatMap((line) => {
    const problem = voltageProblem([line], words.fix);
    return problem ? [{ line, problem }] : [];
  });

  const only =
    selectedIds.length === 1
      ? shapes.find((shape) => shape.id === selectedIds[0])
      : undefined;
  const [open, setOpen] = useState<ReadonlySet<ObstacleType>>(new Set());
  const toggle = (type: ObstacleType) => {
    const next = new Set(open);
    if (!next.delete(type)) next.add(type);
    setOpen(next);
  };
  // What is selected has its group open, until someone closes it.
  const [opened, setOpened] = useState<string>();
  if (opened !== only?.id) {
    setOpened(only?.id);
    if (only?.obstacleType) setOpen(new Set([...open, only.obstacleType]));
  }

  /** The last one selected here, or already when this opened: nothing scrolls. */
  const mine = useRef(only?.id);
  const select = (id: string) => {
    mine.current = id;
    onSelect?.(id);
  };
  const record = useRef<HTMLElement>(null);
  const shown = only?.id;
  useEffect(() => {
    if (shown !== undefined && shown !== mine.current)
      record.current?.scrollIntoView({ block: "nearest" });
    mine.current = undefined;
  }, [shown]);

  const clear = onClear
    ? () => {
        // The record takes its buttons with it, so its row gets the focus.
        if (record.current?.contains(document.activeElement))
          root.current
            ?.querySelector<HTMLElement>("li [aria-pressed=true]")
            ?.focus({ preventScroll: true });
        onClear();
      }
    : undefined;
  return (
    <div
      ref={merged}
      className={cn("bg-surface font-sans text-md text-default", className)}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (event.key !== "Escape" || event.defaultPrevented) return;
        if (!only || !clear) return;
        event.preventDefault();
        clear();
      }}
      {...props}
    >
      {only ? (
        <SelectedRecord
          ref={record}
          shape={only}
          onClear={clear}
          onShow={onShow}
          onEditFacts={onEditFacts}
          words={words}
        />
      ) : null}
      <Section title={site.section.site}>
        <DescriptionList size="sm">
          <DescriptionItem>
            <DescriptionTerm>{site.area.text}</DescriptionTerm>
            <DescriptionDetails numeric>
              {formatArea(area)}
              {sumOfPlotAreas === undefined ? null : (
                <span className="block font-sans text-sm text-muted">
                  {fill(site.area.note, {
                    area: formatArea(sumOfPlotAreas),
                  })}
                </span>
              )}
            </DescriptionDetails>
          </DescriptionItem>
          <DescriptionItem>
            <DescriptionTerm>{site.outerEdge}</DescriptionTerm>
            <DescriptionDetails numeric>
              {formatLength(outerEdge)}
            </DescriptionDetails>
          </DescriptionItem>
          <DescriptionItem>
            <DescriptionTerm>{site.plots}</DescriptionTerm>
            <DescriptionDetails numeric>
              {formatCount(plots.length)}
            </DescriptionDetails>
          </DescriptionItem>
          <DescriptionItem>
            <DescriptionTerm>{site.obstacles}</DescriptionTerm>
            <DescriptionDetails numeric>
              {formatCount(obstacles.length)}
            </DescriptionDetails>
          </DescriptionItem>
        </DescriptionList>
      </Section>
      {buildable ? (
        <Section
          title={site.preview.title}
          action={
            <Switch
              checked={buildable.shown}
              onCheckedChange={buildable.onShownChange}
            >
              <span className="sr-only">{site.preview.switch}</span>
            </Switch>
          }
        >
          <p className="text-sm text-muted">
            <b className="text-md font-semibold text-strong tabular-nums">
              {formatArea(buildable.area)}
            </b>{" "}
            {site.preview.body}
          </p>
        </Section>
      ) : null}
      <Section title={site.section.plots}>
        <ul>
          {plots.map((plot) => {
            const selected = selectedIds.includes(plot.id);
            const holes = holesIn(plot);
            return (
              <li
                key={plot.id}
                className={cn(
                  "relative -mx-4 px-4",
                  selected ? "bg-brand-subtle" : "has-[button:hover]:bg-subtle",
                )}
              >
                <div className="grid gap-0.5 border-b border-default py-3 in-[li:last-child]:border-b-0">
                  <div className="flex items-center gap-2">
                    <MapSwatch of={{ use: "plot" }} size="sm" />
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        select(plot.id);
                      }}
                      className="min-w-0 flex-1 cursor-pointer truncate text-left font-medium text-strong after:absolute after:inset-0 focus-visible:after:focus-inside"
                    >
                      {plot.name}
                    </button>
                    {plot.area === undefined ? null : (
                      <span className="tabular-nums">
                        {formatArea(plot.area)}
                      </span>
                    )}
                  </div>
                  <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted tabular-nums">
                    {plot.perimeter === undefined ? null : (
                      <span>
                        {fill(site.plot.perimeter, {
                          length: formatLength(plot.perimeter),
                        })}
                      </span>
                    )}
                    {holes > 0 ? (
                      <span>{plural(holes, site.plot.holes)}</span>
                    ) : null}
                    {plot.overlaps?.map((other) => (
                      <span key={other.id}>
                        {fill(site.plot.overlaps, {
                          name: other.name,
                          area: formatArea(other.area),
                        })}
                      </span>
                    ))}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </Section>
      {obstacles.length > 0 ? (
        <Section title={site.section.obstacles}>
          <ul>
            {byType.map(({ type, those }) => (
              <ObstacleGroup
                key={type}
                type={type}
                obstacles={those}
                open={open.has(type)}
                onToggle={() => {
                  toggle(type);
                }}
                selectedIds={selectedIds}
                onSelect={select}
                words={words}
              />
            ))}
          </ul>
          {toCheck.length > 0 ? (
            <div className="mt-3 grid gap-2">
              {toCheck.map(({ line, problem }) => (
                <ShapeProblem
                  key={line.id}
                  kind="to-check"
                  title={fill(problem.title, {
                    name: line.name,
                  })}
                  actions={
                    <>
                      {onShow ? (
                        <Button
                          size="sm"
                          aria-label={fill(site.show.label, {
                            name: line.name,
                          })}
                          onClick={() => {
                            onShow(line.id);
                          }}
                        >
                          <Icon icon={LocateFixed} />
                          {site.show.text}
                        </Button>
                      ) : null}
                      {onEditFacts ? (
                        <Button size="sm" onClick={onEditFacts}>
                          {site.editFacts}
                        </Button>
                      ) : null}
                    </>
                  }
                >
                  {problem.body}
                </ShapeProblem>
              ))}
            </div>
          ) : null}
        </Section>
      ) : null}
    </div>
  );
}

/** What is selected, to read: changing it starts an import. */
function SelectedRecord({
  ref,
  shape,
  onClear,
  onShow,
  onEditFacts,
  words,
}: {
  ref: Ref<HTMLElement>;
  shape: SiteShape;
  onClear?: () => void;
  onShow?: (id: string) => void;
  onEditFacts?: () => void;
  words: SiteSummaryWords;
}) {
  const { site } = words;
  const plot = shape.use === "plot";
  const folder = shape.folder?.at(-1);
  const kind = words.details[plot ? "plot" : "obstacle"];
  return (
    <Inspector
      ref={ref}
      aria-label={site.selected[plot ? "plot" : "obstacle"]}
      aria-labelledby={undefined}
      className="border-b border-default bg-subtle"
    >
      <InspectorHeader
        className="pb-0"
        picture={
          <MapSwatch
            of={{ use: plot ? "plot" : "obstacle", form: shape.geometry.type }}
          />
        }
        title={shape.name}
        description={folder ? fill(site.selected.from, { kind, folder }) : kind}
        actions={
          onClear ? (
            <Button
              variant="ghost"
              size="sm"
              iconOnly
              aria-label={site.selected.clear}
              onClick={onClear}
            >
              <Icon icon={X} />
            </Button>
          ) : undefined
        }
      />
      <div className="grid gap-3 px-4 pt-3 pb-4">
        <DescriptionList size="sm">
          {recordOf(shape, words).map(({ term, values, numeric }) => (
            <DescriptionItem key={term}>
              <DescriptionTerm>{term}</DescriptionTerm>
              <DescriptionDetails numeric={numeric}>
                {values.map((value, i) => (
                  <span key={i} className="block">
                    {value}
                  </span>
                ))}
              </DescriptionDetails>
            </DescriptionItem>
          ))}
        </DescriptionList>
        {onShow || onEditFacts ? (
          <div className="flex flex-wrap gap-2">
            {onShow ? (
              <Button
                size="sm"
                aria-label={fill(site.show.label, { name: shape.name })}
                onClick={() => {
                  onShow(shape.id);
                }}
              >
                <Icon icon={LocateFixed} />
                {site.show.text}
              </Button>
            ) : null}
            {onEditFacts ? (
              <Button size="sm" onClick={onEditFacts}>
                {site.editFacts}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </Inspector>
  );
}

/** One type of obstacle, with how many there are. It opens to list them. */
function ObstacleGroup({
  type,
  obstacles,
  open,
  onToggle,
  selectedIds,
  onSelect,
  words,
}: {
  type: ObstacleType;
  obstacles: readonly SiteShape[];
  open: boolean;
  onToggle: () => void;
  selectedIds: readonly string[];
  onSelect: (id: string) => void;
  words: SiteSummaryWords;
}) {
  const { site } = words;
  const id = useId();
  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={onToggle}
        className="flex min-h-target-compact w-full cursor-pointer items-center gap-2 rounded-sm text-left focus-visible:focus-inside pointer-coarse:min-h-touch"
      >
        <MapSwatch of={{ obstacle: type }} />
        {site.obstacle.types[type]}{" "}
        <span className="ml-auto text-muted tabular-nums">
          {formatCount(obstacles.length)}
        </span>
      </button>
      {open ? (
        <ul id={id} className="mb-2 pl-8">
          {obstacles.map((obstacle) => {
            const selected = selectedIds.includes(obstacle.id);
            return (
              <li key={obstacle.id}>
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    onSelect(obstacle.id);
                  }}
                  className={cn(
                    "flex min-h-target-compact w-full cursor-pointer items-center justify-between gap-2 rounded-sm px-2 py-1 text-left text-strong focus-visible:focus-inside pointer-coarse:min-h-touch",
                    selected ? "bg-brand-subtle" : "hover:bg-state-hover",
                  )}
                >
                  <span className="min-w-0 truncate">{obstacle.name}</span>{" "}
                  {obstacle.height === undefined ? null : (
                    <span className="shrink-0 text-sm text-muted tabular-nums">
                      {fill(site.obstacle.height, {
                        height: `${String(obstacle.height)} m`,
                      })}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </li>
  );
}
