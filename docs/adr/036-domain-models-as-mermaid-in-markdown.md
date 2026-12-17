# 036. Domain models as Mermaid in Markdown, under docs/domain, agreed before code

- Status: Accepted
- Date: 17 Dec 2026
- Deciders: Arun Patra
- Amends: "Bounded contexts and context map" in [the architecture document](../architecture/software-architecture.md): the context map moves to [docs/domain/context-map.md](../domain/context-map.md)

## Context and problem statement

Each bounded context needs a domain model before it gets code. Issue 17 paused phase 5 so that the Site model could be agreed first, because a model built without the business context costs a lot to undo. The domain expert, the engineers and Claude Code all work on these models, and Claude writes most of them. This ADR answers 3 questions: what format the models are written in, where they live, and how a model becomes agreed and then stays in step with the code.

## Decision drivers

- **Claude writes and reads it well.** Most models are drafted and revised by Claude, so the format must be text that Claude writes fluently and can check before it commits.
- **Versioned like source code.** A model change is a diff that is reviewed in a pull request, with history and blame.
- **Readable where the team already works.** The diagram renders in the GitHub pull request, in the editor and on a phone, with no licence, account or server.
- **Prose beside the diagram.** In DDD the diagram is half of the model. The invariants, the glossary and the open questions matter as much, and they belong on the same page.
- **Easy for people new to UML and DDD.** Most of the team has used neither. The format must be readable at first sight and learnable in an hour.
- **Already in use.** The architecture document's context map and issue 17 already use Mermaid in Markdown.

## Considered options

1. Mermaid diagrams in Markdown files under `docs/domain/`, 1 folder per bounded context.
2. PlantUML files, rendered in CI or by an editor plugin.
3. Context Mapper (CML), a DSL for bounded contexts and aggregates that generates PlantUML.
4. A modelling tool (Enterprise Architect, Visual Paradigm, Cameo) with the model in its own file format.
5. A whiteboard or draw.io as the record.

## Decision outcome

Chosen option: "Mermaid in Markdown under `docs/domain/`", because it is the only option that renders in GitHub pull requests with no extra step, so the review of a model happens where the review of code happens.

- **PlantUML** lost on review: GitHub shows its source, not the picture, unless we build a rendering step. It has richer UML, which we do not need at this level of detail.
- **Context Mapper** lost on reach: Claude writes it less reliably, its tooling is Eclipse or a VS Code extension, and a reviewer sees only generated output. It stays an option for strategic design if context maps grow large.
- **A modelling tool** lost on every driver except UML depth: binary or XML files that do not diff, licences, and a tool that Claude cannot drive.
- **A whiteboard or draw.io** lost as the record because it has no review, history or link from the code. A whiteboard stays useful for sketching (see below).

### What the decision sets

1. **Where models live.** `docs/domain/` holds 1 folder per bounded context, a shared [context map](../domain/context-map.md) and a shared [glossary](../domain/glossary.md) of terms that cross contexts. A context's folder holds `README.md`, `interview.md`, `glossary.md`, `model.md`, `lifecycle.md` and `sequences.md`, copied from [`docs/domain/_template/`](../domain/_template/). Decisions go in ADRs, not in the context's folder.
2. **Diagram types.** Class diagrams for the model, state diagrams for a lifecycle, sequence diagrams for flows, and a flowchart for the context map. Nothing else is needed at the design stage.
3. **Stereotypes.** Lower case, with spaces: `<<aggregate root>>`, `<<entity>>`, `<<value object>>`, `<<domain event>>`, `<<domain service>>`, `<<domain policy>>`, `<<repository>>` (a port), `<<read model>>` and `<<external>>` (another context's aggregate).
4. **Across contexts.** Another context's aggregate sits in its own `namespace`, shows only its ID (and its version when pinned), and is joined by a dependency (`..>`) labelled `by id` or `pins version`. Composition (`*--`) never crosses a context.
5. **Statement states.** Domain knowledge in `interview.md` is Working, Assumption or Agreed, with an ID per context (B1, A1, Q1). Every assumption says what would prove it wrong. Another context cites it with a prefix: "Site A1".
6. **Model status.** A status line sits directly above every diagram in `docs/domain/`: `Status: Proposed`, or `Status: Agreed, <date>, <who>`. A model is agreed when the domain expert, Arun Patra, accepts it; the date goes in `interview.md`.
7. **The repository is the record.** A whiteboard, such as the [PV plant design board](https://claude.ai/artifact/PLd32Lq7svhxMWyyqq9npm), is a draft sketch. Where it differs from the repository, the repository wins once a point is Agreed.
8. **Model first, like contract first.** A change to an aggregate, its invariants or its relationships changes `docs/domain/<context>/` first, in the same pull request as the code. Code names follow the context's glossary.

The full process is in [Model a domain](../how-to/model-a-domain.md).

### Consequences

Good:

- A model change is reviewed in the same place, by the same people and in the same way as a code change, with line comments on the diagram's source and the picture beside it.
- Claude drafts, revises and renders models from a prompt; people review and decide.
- A new engineer reads the domain where the code lives, linked from the `CLAUDE.md` files.
- The architecture document and the domain folders share 1 context map, so the 2 cannot drift.

Bad:

- Mermaid's layout gets cluttered past about 15 classes. We keep 1 diagram per aggregate or per question, which is also good DDD practice.
- GitHub's Mermaid lags behind the newest release. [The Mermaid guide](../learn/mermaid.md) lists the features that are safe to use.
- No check in `make verify` renders the diagrams yet. Until 1 is added, the author renders each changed diagram with the Mermaid CLI, as [Model a domain](../how-to/model-a-domain.md#check-that-every-diagram-renders) shows, and the reviewer looks at the rendered pull request.
- A diagram is not code: it can drift from the code. Rule 8 and the review step below contain that.

### Confirmation

- **Review step.** A pull request that changes a context's `domain` module either changes `docs/domain/<context>/` in the same pull request or says why the model is unchanged.
- **Agents.** The root, backend and web `CLAUDE.md` files point at `docs/domain/` and at the rules above.
- **Rendering.** Each changed diagram is rendered with the Mermaid CLI before the pull request (a manual step until a check is added to `make verify`).

## More information

- [Model a domain](../how-to/model-a-domain.md): the process from issue to code
- [docs/domain/README.md](../domain/README.md): the index of contexts and their status
- [Domain-driven design](../learn/domain-driven-design.md), [hexagonal architecture](../learn/hexagonal-architecture.md) and [Mermaid](../learn/mermaid.md): guides for the team
- Related: [002](002-hexagonal-architecture-with-ddd.md), [017](017-immutable-equipment-spec-revisions.md), [018](018-rest-contract-first-api.md)
- [Issue 17](https://github.com/rensaar/solarlayout-groundmount/issues/17): the first model built this way
