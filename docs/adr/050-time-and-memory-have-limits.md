# 050. Time and memory have limits that every algorithm keeps

- Status: Accepted
- Date: 22 Dec 2026
- Deciders: Arun Patra (that the rules bind all later work, the growth of n log n, the largest size, 1 GB, and checks that stay fast); the DDD session (the technical parts)
- Amended by: [062](062-stress-tests-run-by-hand.md), for where the growth of an algorithm is checked
- Supersedes: none
- Amends: none

## Context and problem statement

A solar park can reach 1 GW, on land files with thousands of shapes. In an earlier product, algorithms that compared everything with everything made people wait and needed 10 GB of memory. Rewritten, the same work needed 1 GB. The hard work is still ahead here: blocks, roads, trenches, shortest paths, shadows, and edits by hand on the canvas. This ADR answers how much time and memory such work may take, and who may make an exception.

## Decision drivers

- A person who edits a plant does not wait for a spinner.
- The backend runs on small machines on AWS Fargate.
- Development and CI stay fast and cheap.
- A rule that lives only in a guide is forgotten under pressure.

## Considered options

1. Limits in an ADR, with a guide for how to keep them, checked in review and by a few small tests.
2. A guide only.
3. Tests of speed at the largest size on every change, or each night.

## Decision outcome

Chosen option: "limits in an ADR", because it binds later work and costs almost no time to check. A guide alone lost because nothing stops a quiet exception. Tests at the largest size lost because they slow every change, and a nightly run costs money.

1. **Growth.** Work grows at most as n log n with the size of its input.
2. **Memory.** 1 request at the largest size works in a heap of 1 GB. When it does not, the algorithm changes, not the machine. Production gets more than that, as a margin and not as room to use.
3. **Size.** The largest size is `lakhusar_input.kmz`, with 15,672 shapes. A later context adds its own largest size to the guide before its first algorithm is built.
4. **Edits by hand.** An edit works out again only what it affects, never the whole plant.
5. **Waiting.** Work that cannot answer a waiting person within 10 seconds at the largest size runs as a job, as the architecture sets, and the screen shows its state.
6. **Exceptions.** Input that is small by nature may grow faster, when the code says what grows and why it stays small. Any other exception needs a new ADR.

[Keep geometry fast](../how-to/keep-geometry-fast.md) says how to keep these limits.

### Consequences

Good:

- The cost of a new feature is known before it is built.
- Machines stay small.

Bad:

- Some algorithms take longer to write. A proven library or a textbook algorithm keeps that small.
- Nothing measures the largest size on every change, so a slow change can pass the tests. The figures in the pull request and the review catch it.

### Confirmation

- A pull request with a new or changed algorithm says what grows, how fast and what it holds, with the time and memory of 1 run by hand at the largest size. The DDD session checks this in review.
- A growth test covers an algorithm that can grow badly. All of them together add at most 10 seconds to `make verify`.
- There is no nightly run.

## More information

- [Asynchronous work](../architecture/software-architecture.md) in the architecture document, for jobs.
- [Issue 99](https://github.com/rensaar/solarlayout-groundmount/issues/99), with the measurements, and [issue 100](https://github.com/rensaar/solarlayout-groundmount/issues/100), on the cost of CI.
