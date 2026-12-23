import { ChoiceStep, StepPanel } from "@solarlayout/ui/site/import-wizard";
import { fill, plural } from "@/application/projects/view";
import { messages } from "@/lib/messages";
import { defectQuestion } from "./questions";
import { type Stage, useChoice, type Wizard } from "./stage";

const { question, back } = messages.site.wizard;

/** Step 3: what only the user can answer, 1 question at a time. */
export function useQuestions(w: Wizard): Stage {
  const questions = w.draft.progress?.questionsOpen ?? [];
  const [first] = questions;
  const key = first === undefined ? "answered" : `defect-${String(first)}`;
  const [look, setLook] = useChoice<string | undefined>(key, undefined);
  const toObstacles = { label: back, onClick: () => w.go("obstacles") };
  const answered = w.draft.progress?.questionsAnswered ?? 0;

  const id = String(first);
  const asked = first === undefined ? undefined : defectQuestion(w, id);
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

  const looked = asked.answers.find((it) => it.id === look) ?? asked.answers[0];
  return {
    screen: key,
    focus: [id],
    closeUp: true,
    panel: (
      <ChoiceStep
        key={key}
        kicker={fill(question.at, {
          number: answered + 1,
          count: answered + questions.length,
        })}
        title={asked.title}
        body={asked.body}
        label={question.options}
        choices={asked.answers}
        onLook={setLook}
        onAnswer={(chosen) => {
          const answer = asked.answers.find((it) => it.id === chosen);
          if (answer) w.change(answer.change);
        }}
        back={toObstacles}
        pending={w.pending}
      />
    ),
    map: { selectedIds: [id], preview: looked.preview },
  };
}
