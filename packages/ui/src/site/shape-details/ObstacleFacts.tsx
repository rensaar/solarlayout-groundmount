"use client";

import { useState } from "react";
import { Undo2 } from "lucide-react";
import {
  Button,
  Checkbox,
  Field,
  Icon,
  InspectorFields,
  NumberInput,
  Segment,
  SegmentedControl,
  Select,
} from "@rensaar/ui";
import { fill, listed, plural } from "../../lib/words";
import type { ObstacleType, SiteShape } from "../site-map";
import {
  factsCleared,
  type ShapeFacts,
  takes,
  typesOf,
} from "./obstacle-facts";
import { shared } from "./shared";
import { ShapeProblem } from "./ShapeProblem";
import { voltageProblem } from "./voltage-problem";
import type { ShapeDetailsWords } from "./words";

export interface ObstacleFactsProps {
  words: ShapeDetailsWords;
  shapes: readonly [SiteShape, ...SiteShape[]];
  /** A change to every one of them. A key with an undefined value clears that fact. */
  onChange: (facts: ShapeFacts) => void;
  /** Only the questions, for a step that says elsewhere what is to check. */
  brief?: boolean;
}

interface Cleared {
  from: ObstacleType;
  to: ObstacleType;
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
    ...(facts.height === undefined
      ? []
      : [fill(cleared.height, { value: String(facts.height) })]),
    ...(facts.canopyWidth === undefined
      ? []
      : [fill(cleared.canopyWidth, { value: String(facts.canopyWidth) })]),
    ...(facts.width === undefined
      ? []
      : [fill(cleared.width, { value: String(facts.width) })]),
  ];
}

/**
 * An obstacle's type and the facts that its type takes: the API says which.
 * With several it shows what they share.
 */
export function ObstacleFacts({
  shapes,
  onChange,
  words,
  brief = false,
}: ObstacleFactsProps) {
  const [only] = shapes;
  const { details, shape: shapeWords } = words;
  const type = shared(shapes, (s) => s.obstacleType);
  const height = shared(shapes, (s) => s.height);
  const canopyWidth = shared(shapes, (s) => s.canopyWidth);
  const width = shared(shapes, (s) => s.width);
  const voltage = shared(shapes, (s) => s.voltage);
  const current = shared(shapes, (s) => s.current);
  const steps = {
    incrementLabel: details.increase,
    decrementLabel: details.decrease,
  };
  const hasHeight = shapes.every((s) => takes(s, "height"));
  const hasCanopy = shapes.every((s) => takes(s, "canopy-width"));
  const wide = shapes.every((s) => takes(s, "width"));
  const hasVoltage = shapes.every((s) => takes(s, "line-voltage"));
  const hasCurrent =
    shapes.every((s) => takes(s, "line-current")) &&
    (!brief || voltage.mixed || voltage.value !== undefined);
  const notKnown = hasVoltage && !voltage.mixed && voltage.value === undefined;
  const toCheck = brief ? undefined : voltageProblem(shapes, words.fix);
  /** "Voltage not known" was unticked, and the voltage is still to be typed. */
  const [giving, setGiving] = useState(false);
  const [lastCleared, setCleared] = useState<Cleared>();
  // An undo elsewhere on the page brings the old type and its facts back.
  const cleared = type.value === lastCleared?.to ? lastCleared : undefined;

  const changeType = (next: ObstacleType) => {
    const gone = shapes.length === 1 ? factsCleared(only) : undefined;
    setGiving(false);
    setCleared(
      gone && only.obstacleType
        ? { from: only.obstacleType, to: next, facts: gone }
        : undefined,
    );
    onChange({ obstacleType: next });
  };

  const gone = cleared ? clearedWords(cleared.facts, details) : [];
  return (
    <>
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
            {typesOf(shapes).map((value) => (
              <option key={value} value={value}>
                {shapeWords.type[value]}
              </option>
            ))}
          </Select>
        </Field>
        {hasVoltage ? (
          <Field
            label={details.voltage}
            help={brief ? details.voltageHelp : undefined}
            className={brief ? "col-span-full" : undefined}
            data-part="voltage"
          >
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
              disabled={notKnown && !giving && !brief}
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
        {hasVoltage && !brief ? (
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
        {hasHeight ? (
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
                // It always has a value, so an empty field changes nothing.
                if (next !== null && next !== height.value)
                  onChange({ height: next });
              }}
            />
          </Field>
        ) : null}
        {hasCanopy ? (
          <Field label={details.canopyWidth}>
            <NumberInput
              {...steps}
              size="sm"
              unit="m"
              min={0}
              required
              value={canopyWidth.value ?? null}
              mixed={canopyWidth.mixed}
              placeholder={canopyWidth.mixed ? details.mixed : undefined}
              onValueCommit={(next) => {
                if (next !== null && next !== canopyWidth.value)
                  onChange({ canopyWidth: next });
              }}
            />
          </Field>
        ) : null}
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
            were: plural(gone.length, details.typeCleared.were),
          })}
        </ShapeProblem>
      ) : null}
    </>
  );
}
