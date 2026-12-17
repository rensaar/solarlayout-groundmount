# 037. Detailed Design before Pre-bid Estimation

- Status: Accepted
- Date: 17 Dec 2026
- Deciders: Arun Patra
- Supersedes: none
- Amends: the first-release scope and the phase 7 row in [the architecture document](../architecture/software-architecture.md#phases)

## Context and problem statement

The architecture delivers Pre-bid Estimation and Detailed Design together in phase 7. On 17 Dec 2026 Arun Patra decided that the pre-bid use cases are deprioritized, not dropped. This ADR answers what phase 7 delivers, and where Pre-bid Estimation goes.

## Decision drivers

- The business puts detailed design first.
- Pre-bid Estimation stays part of the platform's intended scope.
- The phase numbers are used across the documents, so they should not move.

## Considered options

1. Phase 7 delivers Detailed Design only. Pre-bid Estimation is in the backlog, with no phase.
2. Phase 7 delivers both, as first planned.
3. Pre-bid Estimation gets a later numbered phase.

## Decision outcome

Chosen option: "phase 7 delivers Detailed Design only", because it follows the business priority and moves no other phase. Option 2 would spend phase 7 on work the business does not need next. Option 3 would set an order that nobody has decided.

- [ADR 016](016-prebid-and-detailed-design-separate.md) stands: when Pre-bid Estimation is built, it is its own context.
- [ADR 020](020-local-first-build-in-10-phases.md) stands: the build still has 10 phases.
- Detailed Design is the first design context to use a confirmed site.

### Consequences

Good:

- Phase 7 is smaller, and its work goes to the capability the business needs first.
- Detailed Design never depended on Pre-bid Estimation (ADR 016), so nothing is blocked.

Bad:

- The platform cannot compare scenarios until Pre-bid Estimation has a phase. Models built before then must not rule it out.

## More information

- [Phases](../architecture/software-architecture.md#phases)
- The Site interview, where the decision is recorded: [pull request 22](https://github.com/rensaar/solarlayout-groundmount/pull/22)
- Related: [016](016-prebid-and-detailed-design-separate.md), [020](020-local-first-build-in-10-phases.md)
