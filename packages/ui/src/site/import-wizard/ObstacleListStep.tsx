"use client";

import { useState } from "react";
import { ChevronRight, TriangleAlert } from "lucide-react";
import { Button, Icon } from "@rensaar/ui";
import { plural } from "../../lib/words";
import { MapSwatch, type SiteShape } from "../site-map";
import { sizeGiven } from "../site-map/describe";
import { StepPanel } from "./StepPanel";
import type { ObstacleListWords } from "./words";

/** An obstacle of the draft, with what the API says it lacks. */
export interface ListedObstacle {
  shape: SiteShape;
  missing: readonly ("no-type" | "no-height")[];
}

export interface ObstacleListStepProps {
  words: ObstacleListWords;
  title: string;
  body: string;
  obstacles: readonly ListedObstacle[];
  onOpen: (id: string) => void;
  /** Mark more shapes. */
  onMore: () => void;
  onBack: () => void;
  onNext: () => void;
  pending?: boolean;
}

/** Rows shown at a time: a file can have thousands of obstacles. */
const PAGE = 100;

/** The obstacles marked so far. Each opens to check or correct it. */
export function ObstacleListStep({
  words,
  title,
  body,
  obstacles,
  onOpen,
  onMore,
  onBack,
  onNext,
  pending = false,
}: ObstacleListStepProps) {
  const say = words.wizard.obstacles;
  const [shown, setShown] = useState(PAGE);
  const rest = Math.min(PAGE, obstacles.length - shown);
  return (
    <StepPanel
      title={title}
      body={body}
      link={{ label: say.list.more, onClick: onMore }}
      back={{ label: words.wizard.back, onClick: onBack }}
      primary={{
        label:
          obstacles.length === 0
            ? say.without
            : plural(obstacles.length, say.keep),
        onClick: onNext,
      }}
      pending={pending}
    >
      <ul aria-label={say.list.label} className="grid">
        {obstacles.slice(0, shown).map(({ shape, missing }) => (
          <li key={shape.id}>
            <button
              type="button"
              onClick={() => {
                onOpen(shape.id);
              }}
              className="-mx-2 flex min-h-touch w-full cursor-pointer items-center gap-3 rounded-sm px-2 py-1 text-left hover:bg-state-hover"
            >
              <MapSwatch
                size="sm"
                of={
                  shape.geometry.type === "Point" && shape.obstacleType
                    ? { obstacle: shape.obstacleType }
                    : { use: "obstacle", form: shape.geometry.type }
                }
              />
              <span className="min-w-0 flex-1 wrap-anywhere">
                <span className="block text-strong">{shape.name}</span>{" "}
                <span className="block text-sm text-muted">
                  {[
                    shape.obstacleType && words.shape.type[shape.obstacleType],
                    sizeGiven(shape),
                  ]
                    .filter(Boolean)
                    .join(words.details.head.separator)}
                </span>{" "}
                {missing.map((kind) => (
                  <span
                    key={kind}
                    className="flex items-center gap-1 text-sm text-warning"
                  >
                    <Icon icon={TriangleAlert} size="sm" />
                    {say.missing[kind]}
                  </span>
                ))}
              </span>
              <Icon icon={ChevronRight} className="shrink-0 text-muted" />
            </button>
          </li>
        ))}
      </ul>
      {rest > 0 ? (
        <Button
          variant="secondary"
          onClick={() => {
            setShown(shown + PAGE);
          }}
        >
          {plural(rest, say.list.rest)}
        </Button>
      ) : null}
    </StepPanel>
  );
}
