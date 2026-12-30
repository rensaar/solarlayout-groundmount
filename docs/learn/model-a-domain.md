# Model a domain

A bounded context gets its domain model before it gets code: the words it uses, its aggregates and their rules, its lifecycle and its key flows. The model lives in `docs/domain/<context>/` as Markdown with Mermaid diagrams, is reviewed in pull requests like code, and is agreed by the domain expert ([ADR 036](../adr/036-domain-models-as-mermaid-in-markdown.md)).

This guide is for everyone who works on a model: the domain expert, the engineers and Claude Code. If DDD or Mermaid is new to you, read [Domain-driven design](domain-driven-design.md) and [Mermaid](mermaid.md) first; each takes about an hour.

## Contents

- [When you need this guide](#when-you-need-this-guide)
- [The path from issue to code](#the-path-from-issue-to-code)
- [The light path](#the-light-path)
- [Change an agreed model](#change-an-agreed-model)
- [Conventions](#conventions)
- [Discuss a model](#discuss-a-model)
- [Version a model](#version-a-model)
- [Work with Claude Code](#work-with-claude-code)
- [Check that every diagram renders](#check-that-every-diagram-renders)
- [Definition of done for a model](#definition-of-done-for-a-model)

## When you need this guide

| Change                                                            | What to do                                                                                               |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| A new bounded context                                             | [The full path](#the-path-from-issue-to-code), before `make new-context`                                 |
| A new aggregate, invariant or relationship in an existing context | [Change an agreed model](#change-an-agreed-model)                                                        |
| A new or renamed domain term                                      | The context's `glossary.md`, and the [shared glossary](../domain/glossary.md) if another context uses it |
| A field on an aggregate that changes no rule                      | No model change: [Add an endpoint](../how-to/add-an-endpoint.md) is enough                               |
| A change to a context's boundary or to how 2 contexts relate      | The [context map](../domain/context-map.md), and an ADR                                                  |

## The path from issue to code

```mermaid
flowchart TB
  issue["1. Issue"] --> classify["2. Classify<br/>the subdomain"]
  classify --> inputs["3. Record<br/>the inputs"]
  inputs --> interview["4. Interview<br/>in batches"]
  interview --> propose["5. Propose<br/>the model"]
  propose --> review["6. Discuss<br/>in a pull request"]
  review -- "questions" --> interview
  review --> agree["7. Domain expert<br/>agrees"]
  agree --> adr["8. ADRs for<br/>costly decisions"]
  adr --> map["9. Context map<br/>and glossary"]
  map --> code["10. Code"]
```

Steps 4 to 6 loop: most models take several batches of questions before anyone can agree them.

### 1. Open an issue

The issue says what the model is for, not what it should be. [Issue 17](https://github.com/rensaar/solarlayout-groundmount/issues/17) (Site) is the example to copy. It holds:

- **Goal:** the right model for the context's role, not a big model.
- **Deliverable:** 1 pull request with documentation and diagrams only, no code.
- **What the existing documents leave open or contradict,** numbered, each to be answered by the pull request.
- **Guiding questions:** who is the first real consumer, is this where the product wins, which decisions are expensive to reverse, who can say the model is wrong.
- **Required artifacts** and a **definition of done** (see [the end of this guide](#definition-of-done-for-a-model)).

### 2. Classify the subdomain

Decide with the domain expert whether the context is **core** (where the product wins against competitors), **supporting** (the product needs it right, but it is not why customers buy) or **generic** (a solved problem that we buy or copy). [Domain-driven design](domain-driven-design.md#subdomains-core-supporting-generic) explains each.

The class decides the effort: a core context gets the full path and a rich model; a supporting or generic one gets [the light path](#the-light-path). Write the class and the reason in the context's `README.md`.

### 3. Record the inputs

Copy [`docs/domain/_template/`](../domain/_template/) to `docs/domain/<context>/` (lower case, hyphens) and add the context's row to [docs/domain/README.md](../domain/README.md).

In `interview.md`, record each input as numbered statements (B1, B2 …) in the source's own words: a whiteboard, a document, a call, a sample file. Then list where the input differs from the repository, in a table, **without resolving it**. Every difference becomes a question for step 4.

A whiteboard is a draft sketch. The repository is the record, and once a point is Agreed the repository wins.

### 4. Interview in batches

Ask the domain expert in small batches of 3 to 6 questions, grouped by theme. For each:

- **Suggest an answer as an assumption** (A1, A2 …) and say **what would prove it wrong**. A concrete suggestion is faster to correct than an open question is to answer.
- **Say why it matters** and which decision it unblocks.
- **Record the answer in the expert's words** (Q1, Q2 …), then say what it changes: which assumptions it confirms, changes or withdraws, and which new assumptions follow.

Never edit an answered statement. If an answer replaces an earlier one, add a new statement that says so. The record of how the model was reached is as valuable as the model.

Do not invent domain facts. Anything that is not in the repository or in an answer is an assumption or an open question, labelled as such, with the person who can confirm it.

### 5. Propose the model

Write in this order, because each step needs the one before it:

1. **`glossary.md`:** the terms, 1 per concept. Where the field and the code use different words, record both until it is decided.
2. **`model.md`:** 1 class diagram per aggregate or per question, each with its invariants written in words below it and the source of each rule (an answer ID, or "Proposed").
3. **`lifecycle.md`:** a state diagram for each aggregate that has states.
4. **`sequences.md`:** the key flows, including at least 1 that crosses into another context.

Every diagram starts with `Status: Proposed`. Prefer the smallest model that is correct for the real consumers, and flag anything added "for future flexibility" with the reason.

### 6. Discuss in a pull request

Open a **draft pull request** as soon as the first batch is recorded, and push each batch to it. See [Discuss a model](#discuss-a-model). Questions raised in review go back to step 4 as open questions (O1, O2 …) or new assumptions.

### 7. Agree

The domain expert, Arun Patra, agrees a model; nobody else can. When they do:

- Change each agreed diagram's status line to `Status: Agreed, <date>, <name>`.
- Add a row to the "Agreed" table in `interview.md`: the date, what was agreed, and the pull request.
- Change the state in the context's `README.md` and in [docs/domain/README.md](../domain/README.md).

A model can be agreed in parts. A diagram that stays Proposed says so.

### 8. Write the ADRs

A decision that is expensive to reverse gets an ADR in [`docs/adr/`](../adr/README.md), from the [template](../adr/template.md): the options, the trade-offs, the choice and what reversing it would cost. Typical ones: whether an aggregate is versioned and pinned, whether a child keeps its own identity, how coordinates or units are stored. The context's `README.md` lists its ADRs. Take the next free number at the time you open the pull request, and check open pull requests for numbers already taken.

### 9. Update the context map and the shared glossary

If the context's boundary or relationships changed, update the [context map](../domain/context-map.md). If a term is used by another context, add it to the [shared glossary](../domain/glossary.md). Both go in the same pull request as the model.

### 10. Write the code

Only now: `make new-context` and [Add a context](../how-to/add-a-context.md). [Hexagonal architecture](hexagonal-architecture.md#from-model-to-code) shows where each part of the model goes. The code uses the glossary's terms for its class, function and field names.

## The light path

A supporting or generic context, or a small change, does not need the full interview. It still needs:

1. The context's folder with `README.md` (subdomain and reason), `glossary.md` and `model.md`.
2. Its assumptions listed in `interview.md`, each with what would prove it wrong, and the domain expert's answer.
3. A pull request that the domain expert has read.

`lifecycle.md` and `sequences.md` are added when the context has states or flows that cross contexts.

## Change an agreed model

1. **Open an issue or say why in the pull request.** A model changes because something new was learned: record what, as a new statement in `interview.md`.
2. **Change the model first,** in the same pull request as the code. This is model first, as [contract first](../how-to/add-an-endpoint.md) is for the API.
3. **Set the changed diagrams back to `Status: Proposed`** until the domain expert agrees again.
4. **Write a new ADR** if the change reverses an accepted decision. An accepted ADR is never edited.
5. **Check the context map and the shared glossary.**

A pull request that changes a context's `domain` module either changes `docs/domain/<context>/` or says in its description why the model is unchanged.

## Conventions

### Statements

| State      | Means                                                                      | Written by                            |
| ---------- | -------------------------------------------------------------------------- | ------------------------------------- |
| Working    | The domain expert's current best understanding; can change                 | The domain expert, recorded by anyone |
| Assumption | Suggested, not stated by the domain expert; says what would prove it wrong | Claude or an engineer                 |
| Agreed     | Accepted by the domain expert, with the date                               | The domain expert                     |

IDs are per context and never reused: **B** for statements from an input, **A** for assumptions, **Q** for answered questions, **O** for open questions. Cite another context's with a prefix: "Site A1".

### Status line

Directly above every diagram in `docs/domain/`, on its own line:

```text
Status: Proposed
Status: Agreed, 17 Dec 2026, Arun Patra
```

### Stereotypes

Lower case, with spaces. Each maps to a place in the code, as [Hexagonal architecture](hexagonal-architecture.md#from-model-to-code) shows.

| Stereotype           | Means                                                                            |
| -------------------- | -------------------------------------------------------------------------------- |
| `<<aggregate root>>` | The 1 entry point to an aggregate; it keeps the aggregate's rules. Has a TypeID. |
| `<<entity>>`         | Has its own identity inside an aggregate; reached only through the root.         |
| `<<value object>>`   | Defined by its values, never changed in place: a quantity, a shape, a rule.      |
| `<<domain event>>`   | A fact that happened, named in the past tense: `SiteRevised`.                    |
| `<<domain service>>` | A rule that belongs to no single aggregate.                                      |
| `<<domain policy>>`  | A replaceable rule or default: `SetbackRules`.                                   |
| `<<repository>>`     | The port that stores and finds an aggregate, by its root.                        |
| `<<read model>>`     | A view built for a screen or a report, not used to change anything.              |
| `<<external>>`       | Another context's aggregate, shown by its ID only.                               |

### Relationships

| Arrow                     | Means in a domain model                                                             | Use for                                               |
| ------------------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------- |
| `A "1" *-- "0..*" B`      | Composition: B is part of A, lives and dies with it, and changes in A's transaction | An entity or value object inside an aggregate         |
| `A --> "1" B`             | Association: A holds a B                                                            | A value object held by an entity                      |
| `A ..> B : by id`         | Dependency: A knows B only by its ID                                                | Another aggregate, in this context or another         |
| `A ..> B : pins version`  | A holds the ID of 1 fixed version of B                                              | A design that pins a contour version                  |
| `A ..> B : pins revision` | The same, where the domain expert calls it a revision                               | A design that pins a site revision or a spec revision |
| `A ..> E : publishes`     | A emits the event E                                                                 | Domain events                                         |
| `A <\|-- B`               | B is a kind of A                                                                    | Rarely; prefer a value object for a kind              |

Composition (`*--`) never crosses an aggregate's boundary, and never crosses a context. Every relationship has a label and, where it matters, a multiplicity.

### Across contexts

Put another context's aggregate in its own `namespace`, with the `<<external>>` stereotype and only its ID (and its version, when pinned). Join it with `..>` labelled `by id`, `pins version` or `pins revision`.

### Naming

- Classes in PascalCase with the glossary's term: `Site`, `Obstacle`, `SetbackRules`.
- IDs as `<Aggregate>Id`, and the TypeID prefix in the aggregate's section: `SiteId` (`site_`).
- Quantities with their SI unit in words: `height in m`, `capacity in W`. The code uses the shared kernel's value classes.
- Methods as the domain's verbs: `revise()`, `archive()`, `overrideSetback(obstacle, distance)`, not `setStatus()` or `update()`.

### What a diagram does not show

No database columns, JPA or Spring types, DTOs, getters and setters, or framework base classes. A diagram shows what the domain expert would recognise. Keep each diagram under about 15 classes; split by aggregate or by question when it grows.

## Discuss a model

- **In the pull request.** Comment on the line of the diagram's source or of the rule table. Use GitHub's suggestion blocks for wording. To see the diagrams while you review, open the file at the branch ("View file" in the "Files changed" tab).
- **Questions get IDs.** A question raised in review is added to `interview.md` as O1, O2 … with who can answer it, so it is not lost when the thread is resolved.
- **Sketch anywhere, record here.** A whiteboard or a call is a good place to explore. Afterwards, record what was said in `interview.md` as Working statements, with the date and the source.
- **Disagreements are recorded, not fixed silently.** When the model disagrees with code or an ADR, add it to "Where the input differs from the repository" and decide it in the open.

## Version a model

- **Git is the history.** Every change to a model is a pull request. `git log -p docs/domain/site/model.md` shows how the Site model got where it is.
- **1 branch per piece of modelling**, such as 1 per context or per batch of questions. Commits follow the repository's convention: `docs(domain): record batch 2 answers for site`.
- **A model has no version number.** Its state is its status lines plus the "Agreed" table in `interview.md`, which names the pull request where each part was agreed.
- **Never rewrite the record.** Answered statements, agreed rows and accepted ADRs stay as they are; new ones replace them.

## Work with Claude Code

Claude drafts most of the model; people decide. The rules for [domain models](../../.claude/rules/domain-models.md) point Claude at this guide.

### What Claude does

- Reads the sources first: the architecture, the ADRs, the issue, the context's `interview.md`, and the code if it exists.
- Records every input and answer with an ID and a state, and labels every suggestion as an assumption with what would prove it wrong.
- Never invents a domain fact, and never marks anything Agreed.
- Follows the conventions above, renders every changed diagram before it commits, and lists the open questions at the end of each batch.

### Prompts that work

| To                           | Ask Claude                                                                                                                                                                    |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Start a context              | "Start modelling Terrain, issue NN. Copy the template, record what the architecture and ADRs say as B statements, list where they differ, and propose batch 1. No model yet." |
| Record a board or a call     | "Here are my notes from today's call about Site. Record them in interview.md as Working statements, say what each changes, and list the new open questions."                  |
| Ask the next batch           | "Propose batch 3 for Site: setbacks and buildable area. Suggest an answer for each, with what would prove it wrong."                                                          |
| Propose the model            | "Draw the Site aggregate in model.md from the Working and Agreed statements only. Invariants in words, with the source of each."                                              |
| Draw a flow                  | "Add a sequence diagram for importing a KMZ boundary, from upload to a confirmed site, with the failure paths a user sees."                                                   |
| Check the model against code | "Compare docs/domain/project/ with backend/contexts/project and list every difference. Change nothing."                                                                       |
| Explain to a newcomer        | "Explain the Site model to someone new to DDD, using our glossary, in 10 lines."                                                                                              |

### More than 1 session

Run 1 Claude session per context, each on its own branch. A session does not edit another context's folder: it records a cross-context question in its own `interview.md` and in the pull request. ADR numbers are taken when the pull request opens; check open pull requests first.

## Check that every diagram renders

GitHub shows a diagram that does not parse as an error box. Check before you push.

**In the editor.** The Markdown preview of VS Code 1.121 or later shows Mermaid with no extension. An editor built on an older VS Code needs [Markdown Preview Mermaid Support](https://marketplace.visualstudio.com/items?itemName=bierner.markdown-mermaid) (`bierner.markdown-mermaid`).

**With the Mermaid CLI.** It renders every Mermaid block in a Markdown file, and fails on the first that does not parse:

```bash
npx -y @mermaid-js/mermaid-cli@12.2.0 -i docs/domain/site/model.md -o /tmp/site-model.md
```

For every Markdown file changed on the branch:

```bash
git diff --name-only main -- '*.md' | while read -r f; do
  grep -q 'mermaid' "$f" || continue
  npx -y @mermaid-js/mermaid-cli@12.2.0 -i "$f" -o "/tmp/$(basename "$f")" >/dev/null || echo "Does not render: $f"
done
```

The first run downloads a headless Chrome. Claude runs this before every commit that changes a diagram.

**Not on a public site.** Do not paste a model into an online editor such as mermaid.live while it holds anything confidential about a customer or a site.

## Definition of done for a model

- [ ] The context's folder has every file its path needs, linked from its `README.md`.
- [ ] Every statement has an ID and a state; every assumption says what would prove it wrong.
- [ ] Every guiding question in the issue has an answer, a decision, or an open question with an owner.
- [ ] Every diagram has a status line and renders; every invariant is written in words with its source.
- [ ] Every term in the diagrams is in the glossary.
- [ ] The expensive-to-reverse decisions each have an ADR.
- [ ] The context map, the shared glossary and [docs/domain/README.md](../domain/README.md) are up to date.
- [ ] The domain expert has agreed the parts marked Agreed.
