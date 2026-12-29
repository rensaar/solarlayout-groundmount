# Domain models

This folder is the record of the platform's domain: what each bounded context means, the words it uses, its aggregates and their rules, and how its things change over time. It is written before the code and kept in step with it ([ADR 036](../adr/036-domain-models-as-mermaid-in-markdown.md)).

The diagrams are Mermaid in Markdown, so GitHub, VS Code and Cursor show them as pictures. Claude Code drafts most of the content; the team reviews it in pull requests; the domain expert, Arun Patra, agrees it.

## Start here

| If you want to                                  | Read                                                                                                                    |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| See how the contexts fit together               | [Context map](context-map.md)                                                                                           |
| Look up a word that more than 1 context uses    | [Shared glossary](glossary.md)                                                                                          |
| Model a new context, or change an agreed model  | [Model a domain](../learn/model-a-domain.md)                                                                            |
| Learn the DDD words (aggregate, value object …) | [Domain-driven design](../learn/domain-driven-design.md)                                                                |
| See where a model's parts go in the code        | [Hexagonal architecture](../learn/hexagonal-architecture.md)                                                            |
| Read or write a diagram                         | [Mermaid](../learn/mermaid.md)                                                                                          |
| Start a context's folder                        | Copy [`_template/`](_template/) to `docs/domain/<context>/`                                                             |
| Know why we work this way                       | [ADR 036](../adr/036-domain-models-as-mermaid-in-markdown.md), [ADR 002](../adr/002-hexagonal-architecture-with-ddd.md) |

## Contexts

The contexts and their subdomain type come from [the architecture document](../architecture/software-architecture.md#bounded-contexts-and-context-map). A context gets its folder here when its modelling starts. Equipment Catalog was built before this folder existed; its model is in its ADRs until its folder is written.

| Context            | Code                         | Model                                                                                                                                                               | State                                                                                                                       |
| ------------------ | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Project            | `contexts/project`           | [project/](project/README.md), from [issue 89](https://github.com/rensaar/solarlayout-groundmount/issues/89); [ADR 030](../adr/030-project-in-the-first-release.md) | Built: phase 3, then the contract, archiving, restoring and deleting (issue 89, step 3).                                    |
| Equipment Catalog  | `contexts/equipment-catalog` | [ADR 017](../adr/017-immutable-equipment-spec-revisions.md), [ADR 032](../adr/032-equipment-catalog-in-the-first-release.md)                                        | Built (phase 4). Folder not written yet.                                                                                    |
| Site               | `contexts/site`              | [site/](site/README.md), from [issue 17](https://github.com/rensaar/solarlayout-groundmount/issues/17)                                                              | Agreed, 17 Dec 2026. Phase 5 is building it. Last agreed again on 24 Dec 2026. The setbacks are Proposed since 29 Dec 2026. |
| Terrain            | none yet                     | none yet                                                                                                                                                            | Planned (phase 6)                                                                                                           |
| Pre-bid Estimation | none yet                     | none yet                                                                                                                                                            | Backlog, no phase (ADR 037)                                                                                                 |
| Detailed Design    | none yet                     | none yet                                                                                                                                                            | Planned (phase 7)                                                                                                           |

The platform contexts (Identity, Tenancy, Administration, Audit, Entitlements) are generic subdomains. Their decisions are in ADRs 008 to 015, 028 and 034, and they need a folder here only when their model grows beyond those ADRs.

When a context's state changes, update its row in the same pull request.

## Boards and canvases

The pictures behind the models and the platform: the big picture on a whiteboard, and the screens on a design canvas. They live on claude.ai, so this table is where to find them. If a link does not open, ask Arun Patra, who owns them, to share it with you.

| Board or canvas                                                                              | Shows                                                                                                                  | State                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [PV plant design, DDD context map](https://claude.ai/artifact/PLd32Lq7svhxMWyyqq9npm)        | The whole business on 1 board: the contexts, how they connect and who uses them. Start here for the big picture.       | A sketch, last updated on 17 Dec 2026. It is refreshed at milestones, not with each change.                                                                                                                                                                                                                                                                                                                                                   |
| [Site import wizard](https://claude.ai/artifact/R8CC2QKccowoywrLvZRG2t)                      | Each step of the import, suggested and by hand, on desktop, tablet and phone.                                          | Agreed, 20 Dec 2026, Arun Patra. Built in PRs [#84](https://github.com/rensaar/solarlayout-groundmount/pull/84) and [#85](https://github.com/rensaar/solarlayout-groundmount/pull/85).                                                                                                                                                                                                                                                        |
| [Projects list and project page](https://claude.ai/artifact/CPoVsBzTsM72CUxVDDFVpK)          | The projects list, the New project page and a project's page, with each state of a save, on desktop, tablet and phone. | Agreed, 22 Dec 2026, Arun Patra. Built in PR [#93](https://github.com/rensaar/solarlayout-groundmount/pull/93) and, for the contract's kind, archiving, restoring and deleting, in PR [#95](https://github.com/rensaar/solarlayout-groundmount/pull/95).                                                                                                                                                                                      |
| [Managing the site](https://claude.ai/artifact/An6dYviNW9jFQaEw7n4faT)                       | Changing a site without a file, types and facts, drawing obstacles, and removing a site.                               | A starting point, Arun Patra, 22 Dec 2026 (Site Q92). Built for issues [#83](https://github.com/rensaar/solarlayout-groundmount/issues/83), [#102](https://github.com/rensaar/solarlayout-groundmount/issues/102), [#103](https://github.com/rensaar/solarlayout-groundmount/issues/103) and [#109](https://github.com/rensaar/solarlayout-groundmount/issues/109). Where a screen differs from the canvas, the issue has the later decision. |
| [Site page and import review](https://claude.ai/artifact/UYHQ6BmoprVsyzNgKbdhHD)             | The first design of the import review and the site page.                                                               | History. The wizard replaced its import review.                                                                                                                                                                                                                                                                                                                                                                                               |
| [SolarLayout on AWS: light work and jobs](https://claude.ai/artifact/7crGV6oJuoGiPk46CQwzrS) | How the app could run on AWS: which work the API does at once, and which runs as a job.                                | A proposal, not decided. The decision is made in issue [#114](https://github.com/rensaar/solarlayout-groundmount/issues/114), before Terrain.                                                                                                                                                                                                                                                                                                 |

When a new canvas is agreed, add its row in the pull request that builds it. Where a board or canvas differs from the models here, the models win.

## A context's folder

```text
docs/domain/<context>/
  README.md      status, a 1-paragraph summary, and links to everything below
  interview.md   what the domain expert said: statements, assumptions, answers, open questions
  glossary.md    the context's ubiquitous language
  model.md       class diagrams: aggregates, entities, value objects, invariants in words
  lifecycle.md   state diagrams: how an aggregate's state changes
  sequences.md   sequence diagrams: the key flows, inside the context and across contexts
```

A context can add more files (use cases, an accuracy analysis, a thin-slice proposal) and list them in its `README.md`. Decisions do not go here: a decision that is expensive to reverse is an ADR in [`docs/adr/`](../adr/README.md), and the context's `README.md` links to it.

## Conventions in brief

The full rules, with examples, are in [Model a domain](../learn/model-a-domain.md#conventions).

- **Statements** in `interview.md` are **Working**, **Assumption** or **Agreed**, with an ID per context: B1, A1, Q1. Every assumption says what would prove it wrong. Cite another context's with a prefix: "Site A1".
- **Status line** directly above every diagram: `Status: Proposed`, or `Status: Agreed, 17 Dec 2026, Arun Patra`.
- **Stereotypes** in lower case with spaces: `<<aggregate root>>`, `<<entity>>`, `<<value object>>`, `<<domain event>>`, `<<domain service>>`, `<<domain policy>>`, `<<repository>>`, `<<read model>>`, `<<external>>`.
- **Across contexts:** the other aggregate in its own `namespace`, ID only, joined by `..>` labelled `by id`, `pins version` or `pins revision`. Never `*--` across a context.
- **The repository is the record.** A whiteboard is a draft sketch; where it differs, the repository wins once a point is Agreed.
