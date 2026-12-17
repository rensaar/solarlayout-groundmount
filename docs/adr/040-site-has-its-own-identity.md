# 040. A site has its own identity, and a project has at most 1 site

- Status: Accepted
- Date: 17 Dec 2026
- Deciders: Arun Patra
- Supersedes: none
- Amends: the Project and Site rows in [the architecture document](../architecture/software-architecture.md#core-domain-model), which said that a project has exactly 1 site

## Context and problem statement

The architecture gave each project exactly 1 site, but a project is created before any land data arrives. A later release must also support several sites for a project. This ADR answers how a site relates to its project now, so that the later change stays cheap.

## Decision drivers

- A project starts with no site, and later work such as detailed design cannot start without one.
- Several sites for a project must not become expensive to add.
- A design that pins a site must not be affected when the limit changes.

## Considered options

1. A site has its own ID and holds its project's ID. "At most 1 site per project" is 1 rule.
2. The site is part of the project, or shares its ID.
3. Several sites per project now.

## Decision outcome

Chosen option: "its own ID, with the limit as 1 rule", because relaxing the limit then changes 1 rule and 1 database guard. Option 2 makes each later site, and each design that refers to one, a data migration. Option 3 adds screens and choices that the first release does not need.

- `Site` has a `SiteId` (`site_`) and holds its `ProjectId`. A site belongs to 1 project.
- A project has 0 or 1 site. 1 domain policy checks this when a site is added, and a unique constraint guards against 2 confirmations at the same moment.
- Other contexts refer to a site by its `SiteId`, never through its project.
- 2 projects for the same land each have their own site.
- Phase 5 adds no way to delete or archive a project. [ADR 030](030-project-in-the-first-release.md) left that rule to phase 5: when archiving is added, a project's site is archived with it, and its revisions stay readable.

### Consequences

Good:

- Several sites per project can be added without changing Site, its revisions or a design that pins one.

Bad:

- When the limit is relaxed, each screen and API path that assumes 1 site needs a review.
- Land used by 2 projects is imported twice, and a correction is made twice.

**Cost of reversing it:** low for the limit, which is 1 rule and 1 constraint. High for the identity: each stored reference to a site would have to change.

### Confirmation

- A domain test proves that a second site is refused.
- A persistence test proves that 2 confirmations at the same moment make 1 site.

## More information

- [The Site model](../domain/site/model.md)
- [The Site interview](../domain/site/interview.md): Q6, A4, A12
- Related: [030](030-project-in-the-first-release.md), [039](039-immutable-site-revisions-pinned-by-designs.md)
