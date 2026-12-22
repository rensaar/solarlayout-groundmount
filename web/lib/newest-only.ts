/**
 * Asks 1 question at a time. While one is on its way only the newest of the
 * others waits, since the answers to those before it are of no use. An answer
 * is given only while nothing newer was asked.
 */
export function newestOnly<Q, A>(
  send: (question: Q) => Promise<A>,
  answered: (question: Q, answer: A) => void,
) {
  let waiting: { question: Q } | undefined;
  let current: { question: Q } | undefined;
  let busy = false;

  async function run() {
    busy = true;
    try {
      while (waiting) {
        const it = waiting;
        current = it;
        waiting = undefined;
        const answer = await send(it.question);
        if (current === it && waiting === undefined)
          answered(it.question, answer);
      }
    } finally {
      busy = false;
    }
  }

  return {
    ask(question: Q) {
      waiting = { question };
      if (!busy) void run();
    },
    /** No answer is wanted any more. */
    drop() {
      waiting = undefined;
      current = undefined;
    },
  };
}
