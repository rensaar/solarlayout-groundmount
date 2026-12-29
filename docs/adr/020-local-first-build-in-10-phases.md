# 020. Local-first build in 10 phases, with CI, infrastructure and deployment last

- Status: Accepted
- Date: 14 Dec 2026
- Deciders: the 2 platform engineers
- Amended by: [ADR 055](055-staging-before-terrain-deployed-by-a-person.md), for when staging and CI come, [ADR 057](057-aws-resources-from-scripts.md), for infrastructure as code, and [ADR 058](058-checks-run-when-they-are-needed.md), for when `make verify` runs

## Context and problem statement

2 engineers must build the foundation at speed, with no lower standards. CI, cloud infrastructure and deployment each take time to set up. We need to decide the order of work, and how main stays green before CI exists.

## Decision drivers

- Speed comes from sequence, scope and tooling, never from lower standards.
- 1 command must check everything, locally and later in CI.
- Each phase needs a goal and an exit check that a person can run.
- Work that no phase needs yet should be deferred.

## Considered options

1. A local-first build in 10 phases, with 1 verify command enforced by a pre-push hook, and CI, infrastructure and deployment last.
2. CI and cloud environments from day one.

## Decision outcome

Chosen option: "local-first build in 10 phases". The local `make verify` command becomes the CI job unchanged, so CI can come last without losing the gate. Setting up CI and cloud environments from day one would spend early time on work no phase yet needs.

- Phases 0 to 8 run locally, from repository and toolchain to platform completion.
- Phase 9 adds the CI job running `make verify`, infrastructure as code, ECS on Fargate, RDS, S3, SQS and staging.
- A pre-push hook runs `make verify`. Bypassing it (`--no-verify`) is not allowed.
- Each slice runs from database to screen, with tests, catalog strings and docs, before the next one starts.

### Consequences

Good:

- Main stays green without CI, through the pre-push hook.
- Project is built first as the golden path, and later contexts copy its structure through a scaffold.
- Webhooks, LocalStack, the outbox relay, CI and deployment wait until a phase needs them.

Bad:

- Until phase 9, the gate runs only on each engineer's machine.
- No staging environment exists until phase 9, so end-to-end journeys on staging come last.
- Container image scanning starts only once images are built in phase 9.

### Confirmation

Each phase has an exit check. In phase 9, a pull request with a planted violation fails CI, and staging passes the end-to-end journeys.

## More information

- [Sequence of work](../architecture/software-architecture.md#sequence-of-work)
- [Phases](../architecture/software-architecture.md#phases)
- [Guardrails and CI](../architecture/software-architecture.md#guardrails-and-ci)
