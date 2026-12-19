"use client";

import {
  type FocusEvent,
  type ReactNode,
  useLayoutEffect,
  useId,
  useRef,
  useState,
} from "react";
import { LocateFixed, MousePointerClick, Undo2 } from "lucide-react";
import {
  Button,
  Checkbox,
  cn,
  DescriptionDetails,
  DescriptionItem,
  DescriptionList,
  DescriptionTerm,
  EmptyState,
  Field,
  Icon,
  Input,
  Inspector,
  InspectorFields,
  InspectorHeader,
  type InspectorProps,
  InspectorSection,
  NumberInput,
  Segment,
  SegmentedControl,
  Select,
} from "@rensaar/ui";
import { formatCount } from "../../lib/count";
import { useMergedRefs } from "../../lib/refs";
import { fill, listed, plural } from "../../lib/words";
import { MapSwatch, type ObstacleType, type SiteShape } from "../site-map";
import { formatArea, formatLength, sizeGiven } from "../site-map/describe";
import { OBSTACLES } from "../site-map/map-icons";
import { factsCleared, type ShapeFacts, takes } from "./obstacle-facts";
import { ShapeProblem } from "./ShapeProblem";
import { voltageProblem } from "./voltage-problem";
import type { ShapeDetailsWords } from "./words";

/** A mark the API may allow a shape: its `marks`. */
export type ShapeMark = "plot" | "obstacle";

/**
 * Why the API turned a mark off, as a key of the catalog's `details.markOff`:
 * a point is not a plot; joined points make plots only.
 */
export type ShapeMarkOff = "pointNotPlot" | "joinedPointsPlotOnly";

const BOTH: readonly ShapeMark[] = ["plot", "obstacle"];

export interface ShapeDetailsProps extends Omit<
  InspectorProps,
  "children" | "sheet" | "open" | "defaultOpen" | "onOpenChange" | "onChange"
> {
  words: ShapeDetailsWords;
  /** What is selected: one shape, several, or none. */
  shapes: readonly SiteShape[];
  /**
   * A change to every selected shape, as one step to undo. A key with an
   * undefined value clears that fact.
   */
  onChange: (facts: ShapeFacts) => void;
  /** Fly the map to the selection. */
  onShow?: () => void;
  /** The shape's open defects and repairs, such as an `OpenBoundary` or a `RepairDone`. */
  problems?: ReactNode;
  /**
   * The marks the shapes may have, from the API's `marks`. Each one missing is
   * turned off in Use. With neither, only Leave out is possible, and it says
   * so. Default both.
   */
  marks?: readonly ShapeMark[];
  /**
   * The API's reason for the mark `marks` leaves out. It shows under Use,
   * tied to the option it turns off. Never work it out from the geometry:
   * without it there is no help line.
   */
  markOff?: ShapeMarkOff;
}

/** What every one of them has, "mixed" when they differ. */
function shared<T>(
  shapes: readonly SiteShape[],
  read: (shape: SiteShape) => T,
): { value: T | undefined; mixed: boolean } {
  const [first, ...rest] = shapes.map(read);
  return rest.every((value) => value === first)
    ? { value: first, mixed: false }
    : { value: undefined, mixed: true };
}

function describe(shape: SiteShape, { details }: ShapeDetailsWords): string {
  const { geometry } = shape;
  const parts =
    geometry.type === "MultiLineString" ? geometry.coordinates.length : 1;
  const said = shape.joinedFrom
    ? [
        fill(details.joinedFrom, {
          count: formatCount(shape.joinedFrom.length),
        }),
        sizeGiven(shape),
        perimeterOf(shape),
      ]
    : geometry.type === "Point"
      ? [shape.folder?.at(-1), details.kind.point]
      : geometry.type === "Polygon"
        ? [shape.folder?.at(-1), details.kind.area, sizeGiven(shape)]
        : [
            shape.folder?.at(-1),
            ...(shape.length === undefined
              ? // A line marked as a plot has an area, once it is closed.
                [details.kind.line, sizeGiven(shape)]
              : [
                  fill(plural(parts, details.lineParts), {
                    length: formatLength(shape.length),
                  }),
                ]),
          ];
  return said.filter(Boolean).join(details.head.separator);
}

const perimeterOf = ({ perimeter }: SiteShape) =>
  perimeter === undefined ? undefined : formatLength(perimeter);

/**
 * What is selected on the map or in the list: what it is for, its facts, and
 * what needs attention. The fields follow its type and its form. With several
 * selected it shows what they share.
 */
export function ShapeDetails({
  words,
  shapes,
  onChange,
  onShow,
  problems,
  marks = BOTH,
  markOff,
  ref,
  onFocus,
  onBlur,
  className,
  ...rest
}: ShapeDetailsProps) {
  // A fix takes its own button away. The focus then stays in the details,
  // rather than going back to the top of the page.
  const root = useRef<HTMLElement>(null);
  const { details, shape: shapeWords } = words;
  const can = new Set<ShapeMark>(marks);
  const reasonId = useId();
  const reason = markOff && can.size === 1 ? reasonId : undefined;
  const inside = useRef(false);
  useLayoutEffect(() => {
    if (inside.current && document.activeElement === document.body)
      root.current?.focus();
  });
  const props = {
    ...rest,
    ref: useMergedRefs(root, ref),
    tabIndex: -1,
    className: cn("focus-visible:focus-inside", className),
    onFocus: (event: FocusEvent<HTMLElement>) => {
      inside.current = true;
      onFocus?.(event);
    },
    onBlur: (event: FocusEvent<HTMLElement>) => {
      inside.current = false;
      onBlur?.(event);
    },
  };
  const [only] = shapes;
  if (!only)
    return (
      <Inspector
        aria-label={details.label}
        aria-labelledby={undefined}
        {...props}
      >
        <EmptyState
          icon={MousePointerClick}
          titleLevel={2}
          title={details.none.title}
          description={details.none.body}
        />
      </Inspector>
    );
  const many = shapes.length > 1;
  const use = shared(shapes, (s) => s.use).value;
  const form = shared(shapes, (s) => s.geometry.type).value;
  const name = many
    ? fill(details.selected, { count: formatCount(shapes.length) })
    : only.name;
  const key = shapes.map((s) => s.id).join("\n");
  return (
    <Inspector {...props}>
      <InspectorHeader
        // TODO(finding 21): the header does not break a long word itself.
        className="wrap-anywhere"
        picture={
          use ? <MapSwatch of={{ use, form: form ?? "Polygon" }} /> : undefined
        }
        title={name}
        description={
          many
            ? use
              ? shapeWords.use[use]
              : details.mixed
            : describe(only, words)
        }
        actions={
          onShow ? (
            <Button
              variant="ghost"
              size="sm"
              iconOnly
              aria-label={
                many ? details.zoomToSelection : fill(details.zoomTo, { name })
              }
              onClick={onShow}
            >
              <Icon icon={LocateFixed} />
            </Button>
          ) : undefined
        }
      />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <InspectorSection title={details.use}>
          <SegmentedControl
            label={details.use}
            hideLabel
            value={use ?? ""}
            onValueChange={(next) => {
              onChange({ use: next as SiteShape["use"] });
            }}
            className="items-stretch"
          >
            <Segment
              value="plot"
              disabled={!can.has("plot")}
              aria-describedby={can.has("plot") ? undefined : reason}
              className="flex-1"
            >
              {details.plot}
            </Segment>
            <Segment
              value="obstacle"
              disabled={!can.has("obstacle")}
              aria-describedby={can.has("obstacle") ? undefined : reason}
              className="flex-1"
            >
              {details.obstacle}
            </Segment>
            <Segment value="left-out" className="flex-1">
              {details.leaveOut}
            </Segment>
          </SegmentedControl>
          {reason && markOff ? (
            <p id={reason} className="text-sm text-muted">
              {details.markOff[markOff]}
            </p>
          ) : null}
          {can.size === 0 ? (
            <p className="text-sm text-muted">{details.onlyLeaveOut}</p>
          ) : use === "unmarked" ? (
            <p className="text-sm text-muted">
              {many ? details.notMarkedMany : details.notMarked}
            </p>
          ) : use === undefined ? (
            <p className="text-sm text-muted">{details.mixed}</p>
          ) : null}
        </InspectorSection>
        {use === "plot" ? (
          <PlotSection
            key={key}
            shapes={shapes}
            only={only}
            onChange={onChange}
            words={words}
          />
        ) : null}
        {use === "obstacle" ? (
          <ObstacleSection
            key={key}
            shapes={shapes}
            only={only}
            onChange={onChange}
            words={words}
          />
        ) : null}
        {problems ? (
          <InspectorSection title={details.problems}>
            <div className="grid gap-2">{problems}</div>
          </InspectorSection>
        ) : null}
      </div>
    </Inspector>
  );
}

interface SectionProps {
  shapes: readonly SiteShape[];
  only: SiteShape;
  onChange: (facts: ShapeFacts) => void;
  words: ShapeDetailsWords;
}

const Note = ({ children }: { children: ReactNode }) => (
  <span className="block font-sans text-sm text-muted">{children}</span>
);

function NameField({
  only,
  onChange,
  words,
}: Pick<SectionProps, "only" | "onChange" | "words">) {
  const { details } = words;
  const [text, setText] = useState(only.name);
  const [shown, setShown] = useState(only.name);
  // Undone elsewhere, or renamed.
  if (shown !== only.name) {
    setShown(only.name);
    setText(only.name);
  }
  const save = () => {
    const name = text.trim();
    if (name === "") setText(only.name);
    else if (name !== only.name) onChange({ name });
  };
  return (
    <Field label={details.name}>
      <Input
        size="sm"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
        }}
        onBlur={save}
        onKeyDown={(event) => {
          if (event.key === "Enter") save();
        }}
      />
    </Field>
  );
}

function PlotSection({ shapes, only, onChange, words }: SectionProps) {
  const { details } = words;
  const area = shared(shapes, (s) =>
    s.area === undefined ? undefined : formatArea(s.area),
  );
  const stated = shared(shapes, (s) => s.areaInFile);
  const perimeter = shared(shapes, perimeterOf);
  // A plot whose boundary is still open has no measured area, only what its
  // file states.
  const given = ({ value, mixed }: typeof area) => mixed || value !== undefined;
  const overlaps = shapes.length === 1 ? (only.overlaps ?? []) : [];
  return (
    <InspectorSection title={plural(shapes.length, details.plots)}>
      {shapes.length === 1 ? (
        <NameField only={only} onChange={onChange} words={words} />
      ) : null}
      <DescriptionList size="sm">
        {given(area) ? (
          <DescriptionItem>
            <DescriptionTerm>{details.area}</DescriptionTerm>
            <DescriptionDetails numeric>
              {area.value ?? details.mixed}
            </DescriptionDetails>
          </DescriptionItem>
        ) : null}
        {stated.value !== undefined ? (
          <DescriptionItem>
            <DescriptionTerm>{details.areaInFile}</DescriptionTerm>
            <DescriptionDetails numeric>
              {stated.value} <Note>{details.forInformation}</Note>
            </DescriptionDetails>
          </DescriptionItem>
        ) : null}
        {given(perimeter) ? (
          <DescriptionItem>
            <DescriptionTerm>{details.perimeter}</DescriptionTerm>
            <DescriptionDetails numeric>
              {perimeter.value ?? details.mixed}
            </DescriptionDetails>
          </DescriptionItem>
        ) : null}
        {overlaps.length > 0 ? (
          <DescriptionItem>
            <DescriptionTerm>{details.overlaps}</DescriptionTerm>
            <DescriptionDetails>
              {overlaps.map((other) => (
                <span key={other.id} className="block">
                  {[other.name, formatArea(other.area)].join(
                    details.head.separator,
                  )}
                </span>
              ))}
              <Note>{details.noStop}</Note>
            </DescriptionDetails>
          </DescriptionItem>
        ) : null}
      </DescriptionList>
    </InspectorSection>
  );
}

interface Cleared {
  from: ObstacleType;
  facts: ShapeFacts;
}

/** The cleared facts, with the values they had. */
function clearedWords(
  facts: ShapeFacts,
  { cleared }: ShapeDetailsWords["details"],
): string[] {
  return [
    ...("voltage" in facts
      ? [
          facts.voltage === undefined
            ? cleared.voltageNotKnown
            : fill(cleared.voltage, { value: String(facts.voltage) }),
        ]
      : []),
    ...(facts.current === undefined
      ? []
      : [fill(cleared.current, { value: facts.current })]),
    ...(facts.width === undefined
      ? []
      : [fill(cleared.width, { value: String(facts.width) })]),
  ];
}

function ObstacleSection({ shapes, only, onChange, words }: SectionProps) {
  const { details, shape: shapeWords } = words;
  const type = shared(shapes, (s) => s.obstacleType);
  const height = shared(shapes, (s) => s.height);
  const width = shared(shapes, (s) => s.width);
  const voltage = shared(shapes, (s) => s.voltage);
  const current = shared(shapes, (s) => s.current);
  const steps = {
    incrementLabel: details.increase,
    decrementLabel: details.decrease,
  };
  const wide = shapes.every((s) => takes(s, "width"));
  const hasVoltage = shapes.every((s) => takes(s, "line-voltage"));
  const hasCurrent = shapes.every((s) => takes(s, "line-current"));
  const notKnown = hasVoltage && !voltage.mixed && voltage.value === undefined;
  const toCheck = voltageProblem(shapes, words.fix);
  /** "Voltage not known" was unticked, and the voltage is still to be typed. */
  const [giving, setGiving] = useState(false);
  const [cleared, setCleared] = useState<Cleared>();

  const changeType = (next: ObstacleType) => {
    const gone = shapes.length === 1 ? factsCleared(only, next) : undefined;
    setGiving(false);
    setCleared(
      gone && only.obstacleType
        ? { from: only.obstacleType, facts: gone }
        : undefined,
    );
    onChange({ obstacleType: next });
  };

  const gone = cleared ? clearedWords(cleared.facts, details) : [];
  return (
    <InspectorSection title={plural(shapes.length, details.obstacles)}>
      <InspectorFields>
        <Field label={details.type} className="col-span-full">
          <Select
            size="sm"
            required
            value={type.value ?? ""}
            onChange={(event) => {
              changeType(event.target.value as ObstacleType);
            }}
          >
            {type.value === undefined ? (
              <option value="" disabled>
                {type.mixed ? details.mixed : details.chooseType}
              </option>
            ) : null}
            {(Object.keys(OBSTACLES) as ObstacleType[]).map((value) => (
              <option key={value} value={value}>
                {shapeWords.type[value]}
              </option>
            ))}
          </Select>
        </Field>
        {hasVoltage ? (
          <Field label={details.voltage}>
            <NumberInput
              {...steps}
              size="sm"
              unit="kV"
              min={0}
              value={voltage.value ?? null}
              mixed={voltage.mixed}
              placeholder={
                voltage.mixed
                  ? details.mixed
                  : giving
                    ? undefined
                    : details.notKnown
              }
              disabled={notKnown && !giving}
              onValueCommit={(next) => {
                if (next === (voltage.value ?? null)) return;
                setGiving(false);
                onChange({ voltage: next ?? undefined });
              }}
            />
          </Field>
        ) : null}
        {hasCurrent ? (
          <SegmentedControl
            label={details.current}
            value={current.value ?? ""}
            onValueChange={(next) => {
              onChange({ current: next as "AC" | "DC" });
            }}
          >
            <Segment value="AC">{details.currents.AC}</Segment>
            <Segment value="DC">{details.currents.DC}</Segment>
          </SegmentedControl>
        ) : null}
        {hasVoltage ? (
          <Checkbox
            className="col-span-full"
            checked={notKnown && !giving}
            onCheckedChange={(checked) => {
              setGiving(!checked);
              if (checked && !notKnown) onChange({ voltage: undefined });
            }}
          >
            {details.voltageNotKnown}
          </Checkbox>
        ) : null}
        <Field label={details.height}>
          <NumberInput
            {...steps}
            size="sm"
            unit="m"
            min={0}
            required
            value={height.value ?? null}
            mixed={height.mixed}
            placeholder={height.mixed ? details.mixed : undefined}
            onValueCommit={(next) => {
              if (next !== (height.value ?? null))
                onChange({ height: next ?? undefined });
            }}
          />
        </Field>
        {wide ? (
          <Field
            label={details.width}
            optional
            optionalLabel={details.optional}
          >
            <NumberInput
              {...steps}
              size="sm"
              unit="m"
              min={0}
              value={width.value ?? null}
              mixed={width.mixed}
              placeholder={width.mixed ? details.mixed : undefined}
              onValueCommit={(next) => {
                if (next !== (width.value ?? null))
                  onChange({ width: next ?? undefined });
              }}
            />
          </Field>
        ) : null}
      </InspectorFields>
      {wide ? <p className="text-sm text-muted">{details.widthHelp}</p> : null}
      {toCheck ? (
        <ShapeProblem
          kind="to-check"
          title={
            shapes.length === 1
              ? fill(toCheck.title, { name: only.name })
              : undefined
          }
        >
          {toCheck.body}
        </ShapeProblem>
      ) : null}
      {cleared ? (
        <ShapeProblem
          kind="note"
          actions={
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setCleared(undefined);
                onChange({ obstacleType: cleared.from, ...cleared.facts });
              }}
            >
              <Icon icon={Undo2} />
              {details.undo}
            </Button>
          }
        >
          {fill(details.typeCleared.text, {
            from: words.map.say.obstacle[cleared.from],
            cleared: listed(gone),
            apply: plural(gone.length, details.typeCleared.apply),
            were: plural(gone.length, details.typeCleared.were),
          })}
        </ShapeProblem>
      ) : null}
    </InspectorSection>
  );
}
