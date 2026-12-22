import { expect, test } from "vitest";
import { newestOnly } from "./newest-only";

/** A backend that answers when the test says so. */
function backend() {
  const sent: string[] = [];
  const answers: string[] = [];
  let letGo = () => {};
  const { ask, drop } = newestOnly(
    (question: string) => {
      sent.push(question);
      return new Promise<string>((resolve) => {
        letGo = () => resolve(question.toUpperCase());
      });
    },
    (_, answer) => answers.push(answer),
  );
  const answer = async () => {
    letGo();
    await new Promise((resolve) => setTimeout(resolve));
  };
  return { sent, answers, ask, drop, answer };
}

test("sends 1 question at a time, then only the newest, whose answer counts", async () => {
  const { sent, answers, ask, answer } = backend();
  ask("a");
  ask("b");
  ask("c");
  expect(sent).toEqual(["a"]);
  await answer();
  expect(sent).toEqual(["a", "c"]);
  expect(answers).toEqual([]);
  await answer();
  expect(answers).toEqual(["C"]);
});

test("gives no answer that came too late, and goes on with the next question", async () => {
  const { answers, ask, drop, answer } = backend();
  ask("a");
  drop();
  await answer();
  ask("b");
  await answer();
  expect(answers).toEqual(["B"]);
});
