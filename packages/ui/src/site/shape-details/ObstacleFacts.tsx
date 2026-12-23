"use client";

import { useState } from "react";
import { Undo2 } from "lucide-react";
import {
  Button,
  Field,
  Icon,
  InspectorFields,
  Radio,
  RadioGroup,
  Select,
} from "@rensaar/ui";
import { fill, listed, plural } from "../../lib/words";
import type { ObstacleType, SiteShape } from "../site-map";
import { FactField } from "./FactField";
import {
  type FactLimits,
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
  limits: FactLimits;
  /** A change to every one of them. A key with an undefined value clears that fact. The answer says whether the draft has it. */
  onChange: (facts: ShapeFacts) => void | Promise<boolean>;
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
  limits,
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
  const hasHeight = shapes.every((s) => takes(s, "height"));
  const hasCanopy = shapes.every((s) => takes(s, "canopy-width"));
  const wide = shapes.every((s) => takes(s, "width"));
  const hasVoltage = shapes.every((s) => takes(s, "line-voltage"));
  const hasCurrent =
    shapes.every((s) => takes(s, "line-current")) &&
    (!brief || voltage.mixed || voltage.value !== undefined);
  const toCheck = brief ? undefined : voltageProblem(shapes, words.fix);
  const [lastCleared, setCleared] = useState<Cleared>();
  // An undo elsewhere on the page brings the old type and its facts back.
  const cleared = type.value === lastCleared?.to ? lastCleared : undefined;

  const changeType = (next: ObstacleType) => {
    const gone = shapes.length === 1 ? factsCleared(only) : undefined;
    setCleared(
      gone && only.obstacleType
        ? { from: only.obstacleType, to: next, facts: gone }
        : undefined,
    );
    void onChange({ obstacleType: next });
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
          <FactField
            label={details.voltage}
            help={brief ? details.voltageHelp : details.voltageEmpty}
            className="col-span-full"
            unit="kV"
            limit={limits["line-voltage"]}
            value={voltage.value}
            mixed={voltage.mixed}
            onAccept={(next) => onChange({ voltage: next })}
            words={words}
          />
        ) : null}
        {hasCurrent ? (
          <RadioGroup
            label={details.current}
            orientation="horizontal"
            className="col-span-full"
            value={current.value ?? ""}
            onValueChange={(next) => {
              void onChange({ current: next as "AC" | "DC" });
            }}
          >
            <Radio value="AC">{details.currents.AC}</Radio>
            <Radio value="DC">{details.currents.DC}</Radio>
          </RadioGroup>
        ) : null}
        {hasHeight ? (
          <FactField
            label={details.height}
            className={hasCanopy ? undefined : "col-span-full"}
            unit="m"
            limit={limits.height}
            value={height.value}
            mixed={height.mixed}
            onAccept={(next) => onChange({ height: next })}
            words={words}
          />
        ) : null}
        {hasCanopy ? (
          <FactField
            label={details.canopyWidth}
            className={hasHeight ? undefined : "col-span-full"}
            unit="m"
            limit={limits["canopy-width"]}
            value={canopyWidth.value}
            mixed={canopyWidth.mixed}
            onAccept={(next) => onChange({ canopyWidth: next })}
            words={words}
          />
        ) : null}
        {wide ? (
          <FactField
            label={details.width}
            optional={!limits.width.required}
            optionalLabel={details.optional}
            className="col-span-full"
            unit="m"
            limit={limits.width}
            value={width.value}
            mixed={width.mixed}
            onAccept={(next) => onChange({ width: next })}
            words={words}
          />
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
                void onChange({ obstacleType: cleared.from, ...cleared.facts });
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
