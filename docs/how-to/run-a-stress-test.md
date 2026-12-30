# Run a stress test

A stress test asks how fast something is, or how large it can get. It does not ask whether the result is right. It runs on the local machine only, never in `make verify`, a deployment or any other CI ([ADR 062](../adr/062-stress-tests-run-by-hand.md)).

## 1. When

Run the stress tests when an algorithm is new or changed. No other work needs them.

## 2. Run them

```bash
make growth
```

It runs each backend test with the tag `stress`, every time, also when nothing changed. Close heavy programs first.

For the map in the browser, open the largest map story in Storybook and use it by hand. There is no automatic stress test for it.

## 3. Write one

- Give the test the tag, on the class or the method: `@Tag("stress")`. Without it, the test runs in CI.
- For the growth of an algorithm, add it to the context's `GrowthTest`. [Keep geometry fast](keep-geometry-fast.md#5-checks-cheap-and-only-where-they-matter) says what to count.
- Whether the result is right belongs in an everyday test, with a few drawn shapes.

## 4. Write the result in the pull request

Say which algorithm is new or changed, that `make growth` passed and on which commit, and the time and memory of 1 run on the largest file. The review looks for it.
