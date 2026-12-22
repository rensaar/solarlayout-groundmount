import { useState } from "react";
import { ChoiceStep, StepPanel } from "@solarlayout/ui/site/import-wizard";
import { ShapeList } from "@solarlayout/ui/site/shape-list";
import type { SiteMapPick } from "@solarlayout/ui/site/site-map";
import { fill, plural } from "@/application/projects/view";
import { pickTagOf, type PickTag } from "@/application/site/fixes";
import { formatLength, type CurrentLand } from "@/application/site/view";
import { questionsOf } from "@/application/site/wizard";
import { confirmMatch, matchCandidates } from "@/components/site/actions";
import type { MatchCandidates, ShapeKind } from "@/domain/site";
import { messages } from "@/lib/messages";
import { defectQuestion, matchQuestion, revisionLabel } from "./questions";
import { nameOf, type Stage, useChoice, type Wizard } from "./stage";

const words = messages.site;
const { question, choose, back } = words.wizard;
const fixWords = words.review.fix;
const percent = new Intl.NumberFormat("en-IN", { style: "percent" });

/** Step 3: what only the user can answer, 1 question at a time. */
export function useQuestions(w: Wizard): Stage {
  const [first] = questionsOf(
    Object.values(w.facts),
    w.draft.progress?.plotsToFix ?? [],
  );
  const key = first ? `${first.kind}-${String(first.place)}` : "answered";
  const [look, setLook] = useChoice<string | undefined>(key, undefined);
  const [picking, setPicking] = useState<{
    key: string;
    land: string;
    choices: MatchCandidates;
  }>();
  const toObstacles = { label: back, onClick: () => w.go("obstacles") };
  const answered = w.draft.progress?.questionsAnswered ?? 0;
  const open = w.draft.progress?.questionsOpen ?? 0;

  const id = String(first?.place);
  const asked =
    first && (first.kind === "defect" ? defectQuestion : matchQuestion)(w, id);
  if (!asked)
    return {
      screen: "answered",
      panel: (
        <StepPanel
          title={question.answered.title}
          body={plural(answered, question.answered.body)}
          back={toObstacles}
          primary={{ label: question.answered.action, onClick: () => w.go() }}
        />
      ),
    };

  const kicker = fill(question.at, {
    number: answered + 1,
    count: answered + open,
  });
  const land = picking && w.land[picking.land];
  if (picking?.key === key && land) {
    const { choices } = picking;
    const onMap: SiteMapPick = {
      prompt: fill(words.fix.choosingMatch.status, { name: land.name }),
      current: {
        geometry: land.geometry,
        label: revisionLabel(w),
      },
      canPick: (shape) =>
        choices.candidates.some((it) => String(it.place) === shape.id),
      tagOf: (shape) => {
        const facts = w.facts[shape.id];
        const tag = facts && pickTagOf(facts, picking.land, choices);
        const name = nameOf(shape, shape.id);
        return facts && tag
          ? tagWords(tag, name, facts.kind, land, w.land)
          : name;
      },
      onPick: (chosen) => {
        setPicking(undefined);
        w.change((version) =>
          confirmMatch({
            ...w.ref,
            version,
            place: Number(chosen),
            id: picking.land,
          }),
        );
      },
      onCancel: () => setPicking(undefined),
    };
    return {
      screen: `${key}-pick`,
      panel: (
        <StepPanel
          kicker={kicker}
          title={fill(question.pick.title, { name: land.name })}
          body={question.pick.body}
          primary={{
            label: question.pick.back,
            onClick: () => setPicking(undefined),
          }}
          fill={(heading) => (
            <ShapeList
              words={words}
              title={choose.shapes}
              shapes={w.shapes}
              selectedIds={[]}
              onSelectedIdsChange={() => undefined}
              pick={onMap}
              summary={heading}
            />
          )}
        />
      ),
      map: { pick: onMap },
    };
  }

  const { matchOf } = asked;
  const looked = asked.answers.find((it) => it.id === look) ?? asked.answers[0];
  return {
    screen: key,
    focus: asked.pieces ?? [id],
    closeUp: true,
    panel: (
      <ChoiceStep
        key={key}
        kicker={kicker}
        title={asked.title}
        body={asked.body}
        label={question.options}
        choices={asked.answers}
        onLook={setLook}
        onAnswer={(chosen) => {
          const answer = asked.answers.find((it) => it.id === chosen);
          if (answer) w.change(answer.change);
        }}
        link={
          matchOf === undefined
            ? undefined
            : {
                label: question.match.another,
                onClick: () => {
                  void matchCandidates({
                    importId: w.draft.id,
                    landId: matchOf,
                  }).then((choices) => {
                    if (choices) setPicking({ key, land: matchOf, choices });
                  });
                },
              }
        }
        back={toObstacles}
        pending={w.pending}
      />
    ),
    map: {
      ...(asked.label
        ? {
            shapes: w.onMap.map((it) =>
              it.id === id ? { ...it, label: asked.label } : it,
            ),
          }
        : {}),
      selectedIds: [asked.pieces?.[asked.answers.indexOf(looked)] ?? id],
      preview: looked.preview,
      outlines: asked.outlines,
    },
  };
}

// A shape's tag while another is chosen: its figure, or why it cannot be chosen.
function tagWords(
  tag: PickTag,
  name: string,
  kind: ShapeKind,
  currentLand: CurrentLand,
  land: Record<string, CurrentLand>,
): string {
  const current = currentLand.name;
  switch (tag.cause) {
    case "overlap":
    case "distance": {
      const figure =
        tag.cause === "overlap"
          ? percent.format(tag.overlap)
          : formatLength({ value: tag.distance, unit: "m" });
      // Choosing it moves its match: say from which plot or obstacle.
      const other = tag.movesFrom && land[tag.movesFrom]?.name;
      return other
        ? fill(fixWords.candidateMatched, { name, figure, other })
        : fill(fixWords.candidate, { name, figure });
    }
    case "kind":
      return fill(fixWords.otherKind, {
        name,
        kind: fixWords.kinds[kind],
        current,
        wanted: fixWords.kinds[currentLand.kind],
      });
    case "point-not-plot":
      return fill(fixWords.pointNotPlot, { name });
    case "joined-not-obstacle":
      return fill(fixWords.joinedNotObstacle, { name });
    case "no-overlap":
      return fill(fixWords.noOverlap, { name, current });
    case "only-left-out":
      return fill(fixWords.onlyLeftOut, { name });
    case "too-far":
      // The API sends the limit with too-far (Q39).
      return tag.limit
        ? fill(fixWords.tooFar, {
            name,
            current,
            limit: formatLength(tag.limit),
          })
        : name;
  }
}
