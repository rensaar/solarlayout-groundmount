"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Ban,
  ChevronDown,
  ChevronRight,
  Info,
  type LucideIcon,
  Shapes,
  Split,
  SquareDashed,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import {
  Accordion,
  AccordionItem,
  Button,
  Checkbox,
  cn,
  DescriptionDetails,
  DescriptionItem,
  DescriptionList,
  DescriptionTerm,
  Field,
  Icon,
  Select,
} from "@rensaar/ui";
import { formatCount } from "../../lib/count";
import { fill, plural } from "../../lib/words";
import { BuildableArea, type BuildableAreaProps } from "../buildable-area";
import { rowOf } from "../edit-site/SiteItems";
import {
  SetbackField,
  type SetbackFieldProps,
} from "../shape-details/SetbackField";
import type { ObstacleType } from "../site-map";
import { SolvedOverlaps, type SolvedGroup } from "../solved-overlaps";
import { Line, type MadeRepair, Repairs } from "./MoreInformation";
import { SomethingMissing } from "./SomethingMissing";
import { StepPanel } from "./StepPanel";
import { useWizardSize } from "./wizard-size";
import type { ChangeGroupId, ChangesWords } from "./words";

/** 1 plot or obstacle, with what the map calls it. */
export interface ChangeRow {
  id: string;
  name: string;
  /** At the end of its row: "Shape changed", or its type. */
  note?: string;
  /** Under its name: why its land is not what the file draws. */
  detail?: string;
  /** It can be removed here, as only one that was added by hand can. */
  removable?: boolean;
}

export interface AddedRow extends ChangeRow {
  /**
   * Its box is ticked. One that is left out stays in the list, to tick again.
   * Absent where the steps before this one asked it, so there is no box.
   */
  kept?: boolean;
  /** The types to choose from, for one that still needs its type. */
  types?: readonly ObstacleType[];
}

/** The shapes that a plot or obstacle can be matched with. */
export interface MatchOptions {
  /** The one that it has. */
  value?: string;
  /** Absent while they are read. */
  shapes?: readonly { id: string; name: string }[];
}

export type ChangeNotice =
  | "split-plot"
  | "line-to-check"
  | "setback-to-check"
  | "not-shown"
  | "beside-plot"
  | "unmarked";

export interface ChangesStepProps {
  words: ChangesWords;
  /** The plots' total area, written out. Absent while a boundary has an open defect. */
  area?: string;
  /** The site's area until now. Absent for a first import, which has nothing before it. */
  areaBefore?: string;
  /** The setback of the site for all its plots, to change. */
  plotSetback: Pick<SetbackFieldProps, "setback" | "limit" | "onChange">;
  /** How the import changes it, in words: "Now 8 m, was 6 m". Absent when it does not. */
  plotSetbackChange?: string;
  /** What is left to build on, as the import would be saved now. */
  buildable: Omit<BuildableAreaProps, "words" | "heading" | "className">;
  /** Why it cannot be saved. The bar has it where there is room. */
  reason?: ReactNode;
  /** What only the person can put right. Each opens the screen that does it. */
  fix: readonly ChangeRow[];
  onFix: (id: string) => void;
  corrected: readonly ChangeRow[];
  added: readonly AddedRow[];
  onKeep?: (id: string, kept: boolean) => void;
  onType: (id: string, type: ObstacleType) => void;
  removed: readonly ChangeRow[];
  /** The obstacles added by hand that are not on the new land. */
  dropped: readonly ChangeRow[];
  unchanged: readonly ChangeRow[];
  onRemove: (id: string) => void;
  /** The groups that are open. */
  open: readonly ChangeGroupId[];
  onOpenChange: (open: readonly ChangeGroupId[]) => void;
  /** What the map shows as selected. */
  selectedIds: readonly string[];
  onSelect: (id: string | undefined) => void;
  /** For the row that is open. */
  match?: MatchOptions;
  /** Without a shape, the plot or obstacle has none in this file. Absent for land that matches nothing. */
  onMatch?: (id: string, shape: string | undefined) => void;
  /** Each in a sentence. 1 about the plot setback leads to its field, which is here. One without either leads nowhere. */
  notices?: readonly {
    id: string;
    kind: ChangeNotice;
    text: string;
    onClick?: () => void;
    isPlotSetback?: boolean;
    /** The shape that it is about. Who comes back to this step from it sees the line. */
    shape?: string;
  }[];
  repairs?: readonly MadeRepair[];
  /** What happened to the plots that overlapped. */
  overlaps?: readonly SolvedGroup[];
  /** Asks about 2 of them again. */
  onOverlap?: (pair: string) => void;
  onRepair: (id: string) => void;
  onUndoRepair: (id: string) => void;
  /** Chooses the land by hand. Absent where a step does it. */
  onLand?: () => void;
  onObstacles?: () => void;
  /** The `ShapeCard` of the shape that the map shows. */
  card?: ReactNode;
}

const NOTICES: Record<ChangeNotice, { icon: LucideIcon; ink: string }> = {
  "split-plot": { icon: Split, ink: "text-warning" },
  "line-to-check": { icon: TriangleAlert, ink: "text-warning" },
  "setback-to-check": { icon: TriangleAlert, ink: "text-warning" },
  "not-shown": { icon: Ban, ink: "text-muted" },
  "beside-plot": { icon: SquareDashed, ink: "text-muted" },
  unmarked: { icon: Shapes, ink: "text-muted" },
};

/**
 * The last look at an import: what it changes on the site, in groups. A group
 * that has nothing is not there. The bar over it has the Save.
 */
export function ChangesStep(props: ChangesStepProps) {
  const { words, corrected, added, removed, dropped, unchanged, fix } = props;
  const { onMatch, onLand, onObstacles } = props;
  const { selectedIds, onSelect, notices = [], repairs = [] } = props;
  const { overlaps = [] } = props;
  const { changes, check } = words.wizard;
  const size = useWizardSize();
  const phone = size === "phone" || size === "side";
  const panel = useRef<HTMLElement>(null);
  useFocusKept(panel);
  const plotSetback = useRef<HTMLDivElement>(null);
  const toPlotSetback = () => {
    plotSetback.current?.querySelector("input")?.focus();
  };
  const [selected] = selectedIds;
  useLayoutEffect(() => {
    if (selected !== undefined)
      panel.current
        ?.querySelector(rowOf(selected))
        ?.scrollIntoView({ block: "nearest" });
  }, [selected]);
  // Only when the step opens: a click in the list must not move the list. To
  // the middle, as the row above can still grow when its matches are read.
  useLayoutEffect(() => {
    panel.current
      ?.querySelector("[data-of-selected]")
      ?.scrollIntoView({ block: "center" });
  }, []);

  const isFirst = props.areaBefore === undefined;
  const information =
    notices.length +
    repairs.length +
    overlaps.reduce((sum, { lines }) => sum + lines.length, 0);
  const { plotSetbackChange } = props;
  const nothing =
    plotSetbackChange === undefined &&
    [fix, corrected, added, removed, dropped].flat().length === 0;
  const group = (
    id: ChangeGroupId,
    count: number,
    children: ReactNode,
    said = count,
  ) =>
    count > 0 ? (
      <AccordionItem
        key={id}
        value={id}
        title={changes.groups[id]}
        summary={<span className="tabular-nums">{formatCount(said)}</span>}
      >
        {children}
      </AccordionItem>
    ) : null;
  const matched = (row: ChangeRow) =>
    onMatch ? (
      <MatchRow
        key={row.id}
        row={row}
        isOpen={selected === row.id}
        onOpen={onSelect}
        match={props.match}
        onMatch={onMatch}
        words={words}
      />
    ) : (
      <PlainRow
        key={row.id}
        row={row}
        isSelected={selectedIds.includes(row.id)}
        onSelect={onSelect}
      />
    );
  const list = <Row extends ChangeRow>(
    rows: readonly Row[],
    item: (row: Row) => ReactNode,
  ) => (
    <Rows
      rows={rows}
      selected={selected}
      item={item}
      more={words.wizard.obstacles.groups.rest}
    />
  );

  return (
    <StepPanel
      ref={panel}
      title={isFirst ? check.title : changes.title}
      card={props.card}
    >
      {phone && props.reason ? (
        <p role="status" className="flex gap-2">
          <Icon icon={TriangleAlert} className="mt-0.5 shrink-0 text-warning" />
          <span>{props.reason}</span>
        </p>
      ) : null}
      <DescriptionList size="sm">
        <DescriptionItem>
          <DescriptionTerm>
            {isFirst ? changes.area.only : changes.area.now}
          </DescriptionTerm>
          <DescriptionDetails numeric>
            {props.area ?? changes.area.notKnown}
          </DescriptionDetails>
        </DescriptionItem>
        {isFirst ? null : (
          <DescriptionItem>
            <DescriptionTerm>{changes.area.before}</DescriptionTerm>
            <DescriptionDetails numeric>{props.areaBefore}</DescriptionDetails>
          </DescriptionItem>
        )}
      </DescriptionList>
      <div ref={plotSetback}>
        <SetbackField {...props.plotSetback} words={words} of="site" />
      </div>
      <BuildableArea {...props.buildable} words={words} heading="h3" />
      {nothing ? (
        <p role="status" className="flex gap-2">
          <Icon icon={Info} className="mt-0.5 shrink-0 text-muted" />
          {changes.none}
        </p>
      ) : null}
      <Accordion
        flush
        value={[...props.open]}
        onValueChange={(open) => {
          props.onOpenChange(open as ChangeGroupId[]);
        }}
      >
        {group(
          "fix",
          fix.length,
          list(fix, (row) => (
            <PlainRow
              key={row.id}
              row={row}
              isSelected={false}
              onSelect={props.onFix}
              leads
            />
          )),
        )}
        {group(
          "corrected",
          corrected.length + (plotSetbackChange === undefined ? 0 : 1),
          <>
            {plotSetbackChange === undefined ? null : (
              <p
                className={cn(
                  "flex min-h-touch items-center gap-2 border-default px-2",
                  corrected.length > 0 && "border-b",
                )}
              >
                <span className={NAME}>{changes.plotSetback}</span>{" "}
                <span className={NOTE}>{plotSetbackChange}</span>
              </p>
            )}
            {list(corrected, matched)}
          </>,
        )}
        {group(
          "added",
          added.length,
          list(added, (row) => (
            <TickRow
              key={row.id}
              row={row}
              isSelected={selectedIds.includes(row.id)}
              onSelect={onSelect}
              onKeep={props.onKeep}
              onType={props.onType}
              words={words}
            />
          )),
          added.filter((it) => it.kept !== false).length,
        )}
        {group("removed", removed.length, list(removed, matched))}
        {group("dropped", dropped.length, list(dropped, matched))}
        {group(
          "unchanged",
          unchanged.length,
          list(unchanged, (row) => (
            <PlainRow
              key={row.id}
              row={row}
              isSelected={selectedIds.includes(row.id)}
              onSelect={onSelect}
              remove={
                row.removable
                  ? {
                      label: fill(words.edit.removeOne, { name: row.name }),
                      onClick: props.onRemove,
                    }
                  : undefined
              }
            />
          )),
        )}
        {group(
          "information",
          information,
          <ul>
            {repairs.length > 0 ? (
              <Repairs
                words={check.repairs}
                repairs={repairs}
                onRepair={props.onRepair}
                onUndoRepair={props.onUndoRepair}
              />
            ) : null}
            <SolvedOverlaps
              groups={overlaps}
              onChange={props.onOverlap}
              words={words}
            />
            {notices.map(({ id, kind, text, onClick, isPlotSetback, shape }) =>
              onClick || isPlotSetback ? (
                <Line
                  key={id}
                  {...NOTICES[kind]}
                  onClick={isPlotSetback ? toPlotSetback : onClick}
                  isOfSelected={shape !== undefined && shape === selected}
                >
                  {text}
                </Line>
              ) : (
                <li key={id} className="flex min-h-touch items-center gap-2">
                  <Icon
                    icon={NOTICES[kind].icon}
                    className={cn("shrink-0", NOTICES[kind].ink)}
                  />
                  {text}
                </li>
              ),
            )}
          </ul>,
        )}
      </Accordion>
      {onLand && onObstacles ? (
        <SomethingMissing
          title={changes.more.title}
          actions={[
            { label: changes.more.land, onClick: onLand },
            { label: changes.more.obstacles, onClick: onObstacles },
          ]}
        />
      ) : null}
    </StepPanel>
  );
}

/** A change can take away the row that had the focus: the title then has it. */
function useFocusKept(panel: { current: HTMLElement | null }) {
  const last = useRef<EventTarget>(null);
  useEffect(() => {
    const el = panel.current;
    if (!el) return;
    const come = (event: FocusEvent) => {
      last.current = event.target;
    };
    el.addEventListener("focusin", come);
    return () => {
      el.removeEventListener("focusin", come);
    };
  }, [panel]);
  useEffect(() => {
    const isGone = last.current instanceof Element && !last.current.isConnected;
    if (!isGone || document.activeElement !== document.body) return;
    panel.current
      ?.querySelector<HTMLElement>("[data-part=step-title]")
      ?.focus();
  });
}

/** Rows shown at a time. */
const PAGE = 100;

function Rows<Row extends ChangeRow>({
  rows,
  selected,
  item,
  more,
}: {
  rows: readonly Row[];
  selected: string | undefined;
  item: (row: Row) => ReactNode;
  more: ChangesWords["wizard"]["obstacles"]["groups"]["rest"];
}) {
  const [asked, setAsked] = useState(PAGE);
  // One that was chosen on the map is there, however far down it is.
  const shown = Math.max(
    asked,
    rows.findIndex(({ id }) => id === selected) + 1,
  );
  const rest = Math.min(PAGE, rows.length - shown);
  return (
    <div>
      <ul>{rows.slice(0, shown).map(item)}</ul>
      {rest > 0 ? (
        <Button
          variant="link"
          onClick={() => {
            setAsked(shown + PAGE);
          }}
        >
          {plural(rest, more)}
        </Button>
      ) : null}
    </div>
  );
}

const ROW = "border-t border-default first:border-t-0";
const NAME = "min-w-0 flex-1 wrap-anywhere text-strong";
const NOTE = "shrink-0 text-sm text-muted tabular-nums";
const PRESS =
  "flex min-h-touch min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-sm px-2 text-left hover:bg-state-hover focus-visible:focus-inside";

function NameOf({ name, detail }: Pick<ChangeRow, "name" | "detail">) {
  return (
    <span className={NAME}>
      {name}
      {detail ? (
        <span className="block text-sm text-muted">{detail}</span>
      ) : null}
    </span>
  );
}

function PlainRow({
  row: { id, name, note, detail },
  isSelected,
  onSelect,
  leads = false,
  remove,
}: {
  row: ChangeRow;
  isSelected: boolean;
  onSelect: (id: string) => void;
  /** It opens another screen. */
  leads?: boolean;
  remove?: { label: string; onClick: (id: string) => void };
}) {
  return (
    <li
      data-row={id}
      className={cn("flex items-center", ROW, isSelected && "bg-brand-subtle")}
    >
      <button
        type="button"
        aria-pressed={leads ? undefined : isSelected}
        onClick={() => {
          onSelect(id);
        }}
        className={PRESS}
      >
        <NameOf name={name} detail={detail} />{" "}
        {note ? <span className={NOTE}>{note}</span> : null}
        {leads ? (
          <Icon icon={ChevronRight} className="shrink-0 text-muted" />
        ) : null}
      </button>
      {remove ? (
        <Button
          variant="ghost"
          size="sm"
          iconOnly
          aria-label={remove.label}
          onClick={() => {
            remove.onClick(id);
          }}
        >
          <Icon icon={Trash2} />
        </Button>
      ) : null}
    </li>
  );
}

/** Opens to the shape that it is matched with, to choose another. */
function MatchRow({
  row: { id, name, note, detail },
  isOpen,
  onOpen,
  match,
  onMatch,
  words,
}: {
  row: ChangeRow;
  isOpen: boolean;
  onOpen: (id: string | undefined) => void;
  match: MatchOptions | undefined;
  onMatch: (id: string, shape: string | undefined) => void;
  words: ChangesWords;
}) {
  const say = words.wizard.changes.match;
  const content = useId();
  const { value, shapes } = match ?? {};
  return (
    <li data-row={id} className={cn(ROW, isOpen && "bg-brand-subtle")}>
      <div className="flex">
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={isOpen ? content : undefined}
          onClick={() => {
            onOpen(isOpen ? undefined : id);
          }}
          className={PRESS}
        >
          <Icon
            icon={ChevronDown}
            size="sm"
            className={cn(
              "shrink-0 text-muted transition-transform",
              !isOpen && "-rotate-90",
            )}
          />
          <NameOf name={name} detail={detail} />{" "}
          {note ? <span className={NOTE}>{note}</span> : null}
        </button>
      </div>
      {isOpen ? (
        <div id={content} className="px-2 pb-3">
          {shapes?.length === 0 ? (
            <p className="text-sm">{fill(say.nothing, { name })}</p>
          ) : (
            <Field label={say.label}>
              <Select
                size="sm"
                value={value ?? ""}
                disabled={shapes === undefined}
                onChange={(event) => {
                  onMatch(id, event.target.value || undefined);
                }}
              >
                {shapes?.map((shape) => (
                  <option key={shape.id} value={shape.id}>
                    {shape.name}
                  </option>
                ))}
                <option value="">{say.none}</option>
              </Select>
            </Field>
          )}
        </div>
      ) : null}
    </li>
  );
}

/** A plot or obstacle that the file adds, to give its type or, with a box, to leave out. */
function TickRow({
  row: { id, name, note, kept, types },
  isSelected,
  onSelect,
  onKeep,
  onType,
  words,
}: {
  row: AddedRow;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onKeep: ((id: string, kept: boolean) => void) | undefined;
  onType: (id: string, type: ObstacleType) => void;
  words: ChangesWords;
}) {
  const say = words.wizard.changes.type;
  const error = useId();
  const asks = kept !== false && types !== undefined;
  return (
    <li
      data-row={id}
      // The map shows which one it is.
      onFocus={() => {
        if (!isSelected) onSelect(id);
      }}
      className={cn("px-2 py-1", ROW, isSelected && "bg-brand-subtle")}
    >
      <div className="flex min-h-touch items-center gap-2">
        {kept === undefined ? (
          <button
            type="button"
            aria-pressed={isSelected}
            onClick={() => {
              onSelect(id);
            }}
            className="min-h-touch min-w-0 flex-1 cursor-pointer rounded-sm text-left wrap-anywhere text-strong focus-visible:focus-inside"
          >
            {name}
          </button>
        ) : (
          <div className="min-w-0 flex-1 wrap-anywhere">
            <Checkbox
              checked={kept}
              onCheckedChange={(on) => {
                onKeep?.(id, on);
              }}
            >
              {name}
            </Checkbox>
          </div>
        )}
        {asks ? (
          <Select
            size="sm"
            className="w-auto shrink-0"
            aria-label={fill(say.label, { name })}
            aria-invalid
            aria-describedby={error}
            value=""
            onChange={(event) => {
              onType(id, event.target.value as ObstacleType);
            }}
          >
            <option value="" disabled>
              {words.details.chooseType}
            </option>
            {types.map((type) => (
              <option key={type} value={type}>
                {words.shape.type[type]}
              </option>
            ))}
          </Select>
        ) : note ? (
          <span className={NOTE}>{note}</span>
        ) : null}
      </div>
      {asks ? (
        <p id={error} className="pb-1 text-sm text-danger">
          {say.missing}
        </p>
      ) : null}
    </li>
  );
}
