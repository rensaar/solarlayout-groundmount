# 062. Stress tests run by hand on the local machine, never in CI

- Status: Accepted
- Date: 30 Dec 2026
- Deciders: Arun Patra
- Supersedes: none
- Amends: [050](050-time-and-memory-have-limits.md), its Confirmation: where the growth of an algorithm is checked

## Context and problem statement

[ADR 050](050-time-and-memory-have-limits.md) let growth tests run in `make verify`, for at most 10 seconds together. They took 14 seconds of each run on 30 Dec 2026, more than any other test of the domain, and a deployment of changed files ran them again. They draw thousands of plots and trees, while a real site has a few plots and a handful of obstacles. This ADR answers where tests of speed and size run.

## Decision drivers

- A test in CI checks something functional that can really happen.
- An algorithm that grows badly is still found before it is merged.
- A rule that lives only in memory is forgotten.

## Considered options

1. Stress tests stay in the repository, behind their own command, and run by hand.
2. They stay in `make verify`, with fewer shapes and rounds.
3. They are deleted.

## Decision outcome

Chosen option: "behind their own command, and run by hand". Arun Patra said on 30 Dec 2026, by voice (speech recognition):

> "tests should always be very high quality, and it should test something really functional. And we really don't care about [...] extreme things. Which really cannot happen. Of course, the testing for performance and things like that. Like in a session for verification is fine, but honestly, stress testing should never be done in CI at all"

> "Stress testing should always be done on local machines like this, and they should never be done in CI"

Option 2 lost because the counts are steady only after many rounds. Option 3 lost because the next change to an algorithm needs them.

- **A stress test has the tag `stress`.** The `test` task of every backend module leaves that tag out, so `make verify` and the deployment never run one.
- **`make growth` runs them,** on the local machine only.
- **Whoever writes or changes an algorithm runs it,** and writes the result in the pull request.
- **The limits of ADR 050 do not change:** growth of n log n, and 1 GB of heap.

[Run a stress test](../how-to/run-a-stress-test.md) says how.

### Consequences

Good:

- `make verify` and each deployment are faster.
- A growth test may take the time that it needs. The limit of 10 seconds for all of them is gone.

Bad:

- An algorithm that starts to grow badly no longer fails the build. The result in the pull request and the review catch it.

### Confirmation

- The build leaves the tag `stress` out of every module's `test` task.
- The review looks for the result of `make growth` when an algorithm is new or changed, and for a test of size or speed that lacks the tag.

## More information

- [Issue 236](https://github.com/rensaar/solarlayout-groundmount/issues/236)
