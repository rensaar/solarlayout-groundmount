# 001. Modular monolith with 1 deployable

- Status: Accepted
- Date: 14 Dec 2026
- Deciders: the 2 platform engineers

## Context and problem statement

The platform is a B2B, multi-tenant product for renewable energy design. It starts with solar and will add wind, BESS and EMS as new core contexts. The team is 2 senior engineers. We need a shape for the backend that keeps contexts apart without adding operational weight.

## Decision drivers

- Rigour must come from tooling, not ceremony, because the team is 2 senior engineers.
- Bounded contexts must keep clear boundaries as new domains join.
- The build must fail before a bad structure reaches main.
- CI must stay fast and lean.

## Considered options

1. A modular monolith: 1 deployable application, split into modules with enforced boundaries.
2. Microservices: 1 deployable service per context.

## Decision outcome

Chosen option: "modular monolith", because it gives each context a firm boundary inside 1 deployable application. The build enforces those boundaries, so we get the separation without running and releasing many services.

### Consequences

Good:

- 1 container image runs on Amazon ECS with AWS Fargate, and the same image is promoted from staging to production.
- Contexts talk only through published application APIs or domain events, so a context can be reasoned about on its own.
- Future domains (Resource Assessment, Layout, Energy Yield, BESS, EMS) join as new core contexts in the same way.

Bad:

- Boundaries hold only while the build rules hold. A weakened guardrail would let contexts tangle.
- All contexts ship together in 1 release.

### Confirmation

Gradle module dependencies, Konsist and ArchUnit tests and Spring Modulith verification check the direction of dependencies between layers and contexts. Each fails `make verify` when broken.

## More information

- [Goals, principles and non-negotiables](../architecture/software-architecture.md#goals-principles-and-non-negotiables)
- [Module and code structure](../architecture/software-architecture.md#module-and-code-structure)
- [Environments and deployment](../architecture/software-architecture.md#environments-and-deployment)
- Related: [002](002-hexagonal-architecture-with-ddd.md)
