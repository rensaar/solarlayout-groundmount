import { useRef, useState } from "react";
import type { MapPosition } from "@solarlayout/ui/map-base";
import { drawnGeometry } from "@/application/site/drawing";
import type {
  DrawnShapeProblem,
  Geometry,
  ObstacleType,
  ShapeKind,
} from "@/domain/site";
import { newestOnly } from "@/lib/newest-only";
import { checkShape } from "./actions";

type Corners = readonly MapPosition[];

interface Question {
  corners: Corners;
  type: ObstacleType;
  geometry: Geometry;
}

interface Answer {
  corners: Corners;
  problem?: DrawnShapeProblem;
}

const NONE: Corners = [];

const isUnfinished = (problem: DrawnShapeProblem | undefined) =>
  problem === "too-few-points" || problem === "too-few-corners";

/**
 * A line or an area while a person draws it. After each corner the API says
 * whether the shape can be used, and nothing here does. Without an answer it
 * can be finished, since adding it checks the same.
 */
export function useDrawnShape() {
  const [corners, setCorners] = useState(NONE);
  /** The answer to the newest question that has one. */
  const [answer, setAnswer] = useState<Answer>();
  /** The corners that are on their way to the draft. */
  const [sent, setSent] = useState<Corners>();
  /** The corners now, for an answer that comes later. */
  const now = useRef(NONE);
  const [checks] = useState(() =>
    newestOnly(
      ({ type, geometry }: Question) => checkShape({ type, geometry }),
      ({ corners }, answered) =>
        setAnswer({ corners, problem: answered?.problem }),
    ),
  );

  const isSent = corners.length > 0 && sent === corners;
  const known = answer?.corners === corners ? answer : undefined;

  function clear() {
    now.current = NONE;
    checks.drop();
    setCorners(NONE);
    setAnswer(undefined);
  }

  return {
    corners,
    /** It is on its way to the draft, and stays as it is until the answer. */
    isSent,
    problem: known?.problem,
    /** What the button that finishes it can do. While an answer is awaited it stays as the last one left it, but cannot be pressed. */
    finish:
      known && known.problem === undefined && !isSent
        ? ("ready" as const)
        : answer === undefined || isUnfinished(answer.problem)
          ? undefined
          : ("waits" as const),
    change(type: ObstacleType, kind: ShapeKind, next: Corners) {
      if (isSent) return;
      const [first, ...others] = next;
      if (first === undefined) return clear();
      now.current = next;
      setCorners(next);
      checks.ask({
        corners: next,
        type,
        geometry: drawnGeometry(kind, [first, ...others]),
      });
    },
    clear,
    send() {
      setSent(corners);
      return {
        corners,
        /** The person still has it before them. */
        isShown: () => now.current === corners,
        /** The draft has it. */
        added: () => {
          if (now.current === corners) clear();
        },
        /** It is still to be added, and can change again. */
        failed: () => setSent(undefined),
      };
    },
  };
}
