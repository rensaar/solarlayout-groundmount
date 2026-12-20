"use client";

import {
  type FocusEvent,
  type ReactNode,
  useLayoutEffect,
  useId,
  useRef,
  useState,
} from "react";
import { LocateFixed, MousePointerClick } from "lucide-react";
import {
  Button,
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
  InspectorHeader,
  type InspectorProps,
  InspectorSection,
  Segment,
  SegmentedControl,
} from "@rensaar/ui";
import { formatCount } from "../../lib/count";
import { useMergedRefs } from "../../lib/refs";
import { fill, plural } from "../../lib/words";
import { MapSwatch, type SiteShape } from "../site-map";
import { formatArea, formatLength, sizeGiven } from "../site-map/describe";
import type { ShapeFacts } from "./obstacle-facts";
import { ObstacleFacts } from "./ObstacleFacts";
import { shared } from "./shared";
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
          <InspectorSection title={plural(shapes.length, details.obstacles)}>
            <ObstacleFacts
              key={key}
              shapes={[only, ...shapes.slice(1)]}
              onChange={onChange}
              words={words}
            />
          </InspectorSection>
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
