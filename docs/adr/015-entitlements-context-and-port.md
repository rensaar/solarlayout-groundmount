# 015. Entitlements context and port now, with a permissive adapter until plans are defined

- Status: Accepted
- Date: 14 Dec 2026
- Deciders: the 2 platform engineers

## Context and problem statement

The platform will sell plans with limits, such as Free and Paid. The names and limits of those plans are not yet defined. We need to decide where plan limits are checked, before the plans themselves exist.

## Decision drivers

- Entitlement checks are a first-release platform capability.
- Plan names and limits are an open item.
- Use cases should not change when plans are defined.

## Considered options

1. An Entitlements context and port now, with a permissive stub adapter until plans are defined.
2. Plan checks in code.

## Decision outcome

Chosen option: "Entitlements context and port now, with a permissive adapter". Entitlements is 1 of the 5 platform contexts, alongside Identity, Tenancy, Administration and Audit. Use cases ask the port; the stub adapter allows each request for now. Plan checks in code would spread plan rules across use cases.

### Consequences

Good:

- When plans are defined, the adapter changes, and the use cases that call the port stay as they are.
- Plans and entitlements are global tables, owned by staff.
- An entitlement such as `report.download` has 1 place to live.

Bad:

- Until plans are defined, the stub grants everything, so no limit is enforced.
- The context exists before it carries real rules.

### Confirmation

The entitlements stub is delivered in phase 8.

## More information

- [Bounded contexts and context map](../architecture/software-architecture.md#bounded-contexts-and-context-map)
- [Deferred decisions and open items](../architecture/software-architecture.md#deferred-decisions-and-open-items)
- [Phases](../architecture/software-architecture.md#phases)
