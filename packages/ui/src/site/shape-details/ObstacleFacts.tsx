"use client";

import { type ReactNode, useState } from "react";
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
  sidesOf,
  type ShapeFacts,
  takes,
  typesOf,
} from "./obstacle-facts";
import { SetbackField } from "./SetbackField";
import { shared } from "./shared";
import { ShapeProblem } from "./ShapeProblem";
import { voltageProblem } from "./voltage-problem";
import { VoltageField } from "./VoltageField";
import type { ShapeDetailsWords } from "./words";

export interface ObstacleFactsProps {
  words: ShapeDetailsWords;
  shapes: readonly [SiteShape, ...SiteShape[]];
  limits: FactLimits;
  /** A change to every one of them. A key with an undefined value clears that fact. The answer says whether the draft has it. */
  onChange: (facts: ShapeFacts) => void | Promise<boolean>;
  /** What is measured on it, which its setback comes after. */
  children?: ReactNode;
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
    ...(facts.setback === undefined
      ? []
      : [fill(cleared.setback, { value: String(facts.setback) })]),
  ];
}

/**
 * An obstacle's type and the facts that its type takes: the API says which.
 * With several it shows what they share, and no setback.
 */
export function ObstacleFacts({
  shapes,
  limits,
  onChange,
  words,
  children,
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
  const hasCurrent = shapes.every((s) => takes(s, "line-current"));
  const toCheck = voltageProblem(shapes, words.fix);
  const setback = shapes.length === 1 ? only.setback : undefined;
  const sides = sidesOf(only);
  const [lastCleared, setCleared] = useState<Cleared>();
  // An undo elsewhere on the page brings the old type and its facts back.
  const cleared = type.value === lastCleared?.to ? lastCleared : undefined;
  /** The own setback that a line had, with the voltage and current it was for. */
  const [ownWas, setOwnWas] = useState<ShapeFacts>();
  // The API says whether the change took it away. With the old voltage and
  // current back, an undo elsewhere on the page did it.
  const isOwnGone =
    ownWas !== undefined &&
    setback?.from === "default" &&
    (only.voltage !== ownWas.voltage || only.current !== ownWas.current);

  /** Another voltage or current, which may take the line's own setback away. */
  const changeLine = (next: ShapeFacts) => {
    if (setback?.from === "own")
      setOwnWas({
        voltage: only.voltage,
        current: only.current,
        setback: setback.distance,
      });
    return onChange(next);
  };

  const changeType = (next: ObstacleType) => {
    const gone = shapes.length === 1 ? factsCleared(only) : undefined;
    setCleared(
      gone && only.obstacleType
        ? { from: only.obstacleType, to: next, facts: gone }
        : undefined,
    );
    setOwnWas(undefined);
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
        {hasCurrent ? (
          <RadioGroup
            label={details.current}
            orientation="horizontal"
            className="col-span-full"
            value={current.value ?? ""}
            onValueChange={(next) => {
              void changeLine({ current: next as "AC" | "DC" });
            }}
          >
            <Radio value="AC">{details.currents.AC}</Radio>
            <Radio value="DC">{details.currents.DC}</Radio>
          </RadioGroup>
        ) : null}
        {hasVoltage ? (
          <VoltageField
            // Another line, or another kind of current, has its own list.
            key={`${only.id}-${current.value ?? ""}`}
            value={voltage.value}
            mixed={voltage.mixed}
            current={current.value ?? "AC"}
            voltages={limits.voltages[current.value ?? "AC"]}
            limit={limits["line-voltage"]}
            onAccept={(next) => changeLine({ voltage: next })}
            words={words}
          />
        ) : null}
        {hasHeight ? (
          <FactField
            label={details.height}
            help={
              shapes.every((s) => s.heightGiven === false)
                ? details.heightNotGiven
                : undefined
            }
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
            help={details.widthHelp}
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
      {children}
      {setback ? (
        <SetbackField
          words={words}
          of="obstacle"
          setback={setback}
          limit={limits.setback}
          help={sides && details.setback.eachSide[sides]}
          onChange={(next) => {
            setOwnWas(undefined);
            return onChange({ setback: next });
          }}
        />
      ) : null}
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
      {isOwnGone ? (
        <ShapeProblem
          kind="note"
          actions={
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setOwnWas(undefined);
                void onChange(ownWas);
              }}
            >
              <Icon icon={Undo2} />
              {details.undo}
            </Button>
          }
        >
          {fill(details.setbackCleared, { value: String(ownWas.setback) })}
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
