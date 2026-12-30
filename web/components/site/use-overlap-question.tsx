import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ChoiceStep, StepPanel } from "@solarlayout/ui/site/import-wizard";
import type { SiteMapProps, SiteShape } from "@solarlayout/ui/site/site-map";
import { fill } from "@/application/projects/view";
import {
  overlapOnMap,
  overlapQuestion,
  overlapSolved,
} from "@/application/site/overlap-question";
import { pairOf, questionAt } from "@/application/site/overlaps";
import {
  joinPlots,
  keepSharedLand,
  markShapes,
} from "@/components/site/actions";
import type {
  Overlap,
  OverlapAnswer,
  OverlapAnswers,
  SiteImport,
} from "@/domain/site";
import { messages } from "@/lib/messages";
import { newestOnly } from "@/lib/newest-only";
import { overlapAnswersPath } from "@/lib/routes";
import { freshSession } from "@/lib/session";
import type { useChanges } from "./use-changes";

const { wizard } = messages.site;
const words = wizard.overlap;

interface Asked {
  path: string;
  version: number;
}

/** A request of its own, since a Server Action would wait for a change on its way. */
async function read({ path }: Asked): Promise<OverlapAnswers | undefined> {
  if ((await freshSession()) !== "fresh") return undefined;
  try {
    const response = await fetch(path);
    return response.ok
      ? ((await response.json()) as OverlapAnswers)
      : undefined;
  } catch {
    return undefined;
  }
}

/** What each answer for the 2 plots gives, read again when the draft changes. */
function useAnswers(
  { projectId, importId }: { projectId: string; importId: string },
  version: number,
  overlap: Overlap | undefined,
) {
  const [last, setLast] = useState<{
    asked: Asked;
    answers: OverlapAnswers | undefined;
  }>();
  const [questions] = useState(() =>
    newestOnly(read, (asked: Asked, answers) => setLast({ asked, answers })),
  );
  const path =
    overlap && overlapAnswersPath(projectId, importId, overlap.places);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (path === undefined) return;
    questions.ask({ path, version });
    return () => questions.drop();
  }, [questions, path, version, tries]);
  const mine = last?.asked.path === path ? last : undefined;
  return {
    // The answers from before a change stay until the new ones are here.
    answers: mine?.answers,
    failed:
      mine !== undefined &&
      mine.answers === undefined &&
      mine.asked.version === version,
    again: () => {
      setLast(undefined);
      setTries(tries + 1);
    },
  };
}

/**
 * The question about 2 plots that overlap, for each page that asks it, or
 * undefined without an [overlap]. Its map shows what the answer that is
 * looked at gives.
 */
export function useOverlapQuestion({
  target,
  draft,
  overlap,
  shapes,
  nameOf,
  change,
  pending,
  onBack,
  onSolved,
}: {
  /** Names the draft for a change. */
  target: { projectId: string; importId: string };
  draft: Pick<SiteImport, "version" | "overlaps" | "joinedPlots">;
  overlap: Overlap | undefined;
  /** The shapes on the map, as the draft has them. */
  shapes: readonly SiteShape[];
  nameOf: (place: number) => string;
  change: ReturnType<typeof useChanges>["change"];
  pending: boolean;
  /** Leaves the question as it is. Absent where it is the next thing to do. */
  onBack?: () => void;
  onSolved: (said: string) => void;
}):
  | {
      screen: string;
      focus: string[];
      panel: ReactNode;
      map: Pick<SiteMapProps, "shapes" | "selectedIds" | "outlines">;
    }
  | undefined {
  const pair = overlap && pairOf(overlap);
  const { answers, failed, again } = useAnswers(target, draft.version, overlap);
  const [leaving, setLeaving] = useState<string>();
  const [look, setLook] = useState<{ screen: string; id: string }>();

  const question =
    overlap &&
    overlapQuestion({ overlap, others: draft.overlaps, answers, nameOf });
  const leaveOut = leaving === pair ? question?.leaveOut : undefined;
  const screen = `overlap-${pair}${leaveOut ? "-leave-out" : ""}`;
  const shown = leaveOut ?? question;
  const start = leaveOut ? undefined : question?.start;
  const id = look?.screen === screen ? look.id : start;
  const looked = (
    shown?.choices?.find((it) => it.id === id) ?? shown?.choices?.[0]
  )?.answer;
  // The map draws thousands of shapes again only when what it shows changes.
  const lookedId = looked && `${looked.kind}-${looked.place}`;
  const map = useMemo(() => {
    const answer = answers?.answers.find(
      (it) => `${it.kind}-${it.place}` === lookedId,
    );
    return answers && answer
      ? overlapOnMap(shapes, answer, answers)
      : { shapes, selectedIds: [] };
  }, [shapes, answers, lookedId]);

  if (!overlap || !question || !shown) return undefined;

  const { places } = overlap;
  const send = ({ kind, place, appliesNow }: OverlapAnswer) => {
    if (appliesNow) return onBack?.();
    void change(
      (version) => {
        const to = { ...target, version };
        return kind === "keep"
          ? keepSharedLand({ ...to, places, keptBy: place })
          : kind === "join"
            ? joinPlots({ ...to, places })
            : markShapes({
                ...to,
                selection: { places: [place] },
                mark: "left-out",
              });
      },
      () => {
        setLeaving(undefined);
        setLook(undefined);
        onSolved(overlapSolved({ kind, place }, overlap, nameOf));
      },
    );
  };
  const at = questionAt(draft);
  const head = {
    kicker:
      overlap.state === "to-solve" && at.count > 1 && !leaveOut
        ? fill(words.at, at)
        : undefined,
    title: shown.title,
    back: leaveOut
      ? { label: wizard.back, onClick: () => setLeaving(undefined) }
      : onBack && { label: wizard.back, onClick: onBack },
  };
  return {
    screen,
    focus: places.map(String),
    panel: failed ? (
      <StepPanel
        {...head}
        body={words.body.failed}
        primary={{ label: messages.states.tryAgain, onClick: again }}
      />
    ) : (
      <ChoiceStep
        {...head}
        key={screen}
        body={shown.body}
        label={wizard.question.options}
        choices={shown.choices}
        start={start}
        onLook={(id) => setLook({ screen, id })}
        onAnswer={(id) => {
          const chosen = shown.choices?.find((it) => it.id === id);
          if (chosen) send(chosen.answer);
        }}
        link={
          question.leaveOut && !leaveOut
            ? {
                label: question.leaveOut.link,
                onClick: () => setLeaving(pair),
              }
            : undefined
        }
        pending={pending}
      />
    ),
    map,
  };
}
