# Mermaid for domain models

[Mermaid](https://mermaid.js.org/) draws diagrams from text written inside a Markdown code block marked `mermaid`. GitHub, VS Code, Cursor and Notion show the picture; git stores the text, so a diagram is versioned, diffed and reviewed like code ([ADR 036](../adr/036-domain-models-as-mermaid-in-markdown.md)). This guide teaches the 4 diagram types the domain models use, with blocks you can copy. It takes about an hour, less if you have used UML.

## Contents

- [Where the diagrams show](#where-the-diagrams-show)
- [Read a class diagram](#read-a-class-diagram)
- [Class diagrams: the model](#class-diagrams-the-model)
- [State diagrams: a lifecycle](#state-diagrams-a-lifecycle)
- [Sequence diagrams: a flow](#sequence-diagrams-a-flow)
- [Flowcharts: the context map](#flowcharts-the-context-map)
- [Safe features, and what to avoid](#safe-features-and-what-to-avoid)
- [When a diagram does not render](#when-a-diagram-does-not-render)
- [Read more](#read-more)

## Where the diagrams show

| Where                   | How                                                                                                   |
| ----------------------- | ----------------------------------------------------------------------------------------------------- |
| GitHub                  | On any Markdown file, in a pull request's "View file", in issues and in comments. Nothing to set up.  |
| VS Code, Cursor         | The Markdown preview: built into VS Code 1.121 or later; older builds need `bierner.markdown-mermaid` |
| A terminal, or Claude   | The Mermaid CLI: [Model a domain](../how-to/model-a-domain.md#check-that-every-diagram-renders)       |
| A browser, for practice | [mermaid.live](https://mermaid.live), for diagrams with nothing confidential in them                  |

A block looks like this in the Markdown file:

````markdown
```mermaid
classDiagram
  class Project
```
````

## Read a class diagram

If UML is new to you, this is all you need to read a model.

- **A box is a class**: a concept in the domain. Its top part has the name and, in `<< >>`, its stereotype: what kind of thing it is in DDD ([Model a domain](../how-to/model-a-domain.md#stereotypes)).
- **The middle part lists what it holds**: `ProjectId id` is a field `id` of type `ProjectId`.
- **The bottom part lists what it does**: `revise(details)` is a method. A line ending in `)` is a method.
- **A line between boxes is a relationship.** The end of the line and its label say which kind:

| You see                       | Read it as                                                         |
| ----------------------------- | ------------------------------------------------------------------ |
| Line with a filled diamond    | "Is made of": the part lives and dies with the whole (composition) |
| Solid line with an arrow      | "Has": the class holds the other (association)                     |
| Dashed line with an arrow     | "Uses" or "knows by ID" (dependency); the label says which         |
| Line with an empty triangle   | "Is a kind of" (inheritance)                                       |
| `1`, `0..1`, `0..*`, `1..*`   | How many: exactly 1, at most 1, any number, at least 1             |
| A box inside a labelled frame | The frame is a namespace: here, a bounded context                  |

## Class diagrams: the model

Status: Proposed (an example, not a model)

```mermaid
classDiagram
  direction TB
  namespace ProjectContext {
    class Project {
      <<aggregate root>>
      ProjectId id
      ProjectDetails details
      Long version
      revise(details, at) Project
    }
    class ProjectDetails {
      <<value object>>
      String name
      Power contractedCapacityAc [0..1]
    }
    class ProjectRepository {
      <<repository>>
      find(id) Project
      add(project, by)
    }
  }
  namespace TenancyContext {
    class Tenant {
      <<external>>
      TenantId id
    }
  }
  Project --> "1" ProjectDetails : has
  ProjectRepository ..> Project : stores
  Project ..> Tenant : by id
  note for Project "A change names the version it was made from"
```

The syntax, line by line:

| Write                            | For                                                                         |
| -------------------------------- | --------------------------------------------------------------------------- |
| `classDiagram`                   | The first line                                                              |
| `direction TB` or `direction LR` | Top to bottom, or left to right                                             |
| `namespace Name { ... }`         | A frame around classes; here, 1 per bounded context. No spaces in the name. |
| `class Name { ... }`             | A class and its members, 1 per line                                         |
| `<<aggregate root>>`             | The stereotype, as the first line inside the class                          |
| `Type name`                      | A field                                                                     |
| `name(args) ReturnType`          | A method                                                                    |
| `A "1" *-- "0..*" B : contains`  | Composition, with multiplicities and a label                                |
| `A --> "1" B : has`              | Association                                                                 |
| `A ..> B : by id`                | Dependency                                                                  |
| `A <\|-- B`                      | B is a kind of A                                                            |
| `note for A "text"`              | A note attached to a class                                                  |
| `List~Obstacle~`                 | A generic type: `List<Obstacle>`                                            |

Write the invariants as text under the diagram, not in notes: a table of rules is easier to review and to cite than a note in a picture.

## State diagrams: a lifecycle

Status: Proposed (an example, not a model)

```mermaid
stateDiagram-v2
  direction LR
  [*] --> Draft : import
  Draft --> Draft : correct
  state complete <<choice>>
  Draft --> complete : confirm
  complete --> Confirmed : every rule holds
  complete --> Draft : a rule is broken
  Draft --> [*] : discard
  Confirmed --> Confirmed : revise
  note right of Confirmed
    Each revision is a new version.
    Designs keep the version they pinned.
  end note
```

| Write                          | For                                              |
| ------------------------------ | ------------------------------------------------ |
| `stateDiagram-v2`              | The first line (always `-v2`)                    |
| `[*] --> A`                    | The start state                                  |
| `A --> [*]`                    | An end state                                     |
| `A --> B : command`            | A transition, labelled with the command or event |
| `state name <<choice>>`        | A decision point                                 |
| `state Active { ... }`         | A state with states inside it                    |
| `note right of A` … `end note` | A note                                           |

## Sequence diagrams: a flow

Status: Proposed (an example, not a model)

```mermaid
sequenceDiagram
  autonumber
  actor Engineer
  participant Web as adapter-web
  participant UC as ConfirmSite
  participant Site as Site
  participant Design as Detailed Design
  Engineer->>Web: confirm the draft
  Web->>UC: command
  UC->>Site: confirm(draft)
  alt the boundary is not closed
    Site-->>UC: violations
    UC-->>Web: problem
    Web-->>Engineer: 422 with what to fix
  else valid
    Site-->>UC: confirmed version 3
    UC-)Design: SiteConfirmed
    Note over UC,Design: Nobody waits for the event
    UC-->>Web: site
    Web-->>Engineer: 200
  end
```

| Write                         | For                                                       |
| ----------------------------- | --------------------------------------------------------- |
| `sequenceDiagram`             | The first line                                            |
| `autonumber`                  | Number each step, so a rule table can cite "step 5"       |
| `actor Name`                  | A person                                                  |
| `participant X as Long name`  | A system, layer or context, with a short alias            |
| `A->>B: text`                 | A call                                                    |
| `B-->>A: text`                | A reply                                                   |
| `A-)B: text`                  | An event or message that nobody waits for                 |
| `alt` … `else` … `end`        | Alternatives: the happy path and each failure a user sees |
| `opt` … `end`, `loop` … `end` | An optional step, a repeated step                         |
| `Note over A,B: text`         | A note across participants                                |

## Flowcharts: the context map

Status: Proposed (an example, not a model)

```mermaid
flowchart LR
  subgraph product["Product contexts"]
    site["Site"]
    design["Detailed Design"]
  end
  subgraph platform["Platform"]
    ten["Tenancy"]
  end
  design -- "pins revision" --> site
  product -- "conformist" --> platform
```

| Write                            | For                                         |
| -------------------------------- | ------------------------------------------- |
| `flowchart LR` or `flowchart TB` | The first line, with its direction          |
| `id["Label<br/>second line"]`    | A box. The ID has no spaces; the label can. |
| `subgraph id["Label"]` … `end`   | A group of boxes                            |
| `A -- "label" --> B`             | A labelled arrow                            |
| `A -.-> B`                       | A dashed arrow                              |

The full context map is [docs/domain/context-map.md](../domain/context-map.md).

## Safe features, and what to avoid

GitHub's Mermaid is often a release or 2 behind the newest. Everything in this guide renders on GitHub today. Beyond it:

- **Use** only the 4 diagram types above.
- **Do not use** themes, `%%{init: ...}%%` blocks, `classDef` or `style` colours: the diagrams must read in light and dark themes, and colour carries no meaning a reviewer can rely on.
- **Do not use** `click` links or callbacks: GitHub ignores them.
- **Do not use** the newest diagram types (architecture, block, packet and similar): they may not render on GitHub.
- **Keep it small:** about 15 classes or 10 participants. Split by aggregate, by flow or by question.

## When a diagram does not render

GitHub shows an error box with the line it could not read. The usual causes:

| Symptom                                  | Cause and fix                                                                     |
| ---------------------------------------- | --------------------------------------------------------------------------------- |
| A field shows as a method                | The line ends in `)`. Write `height in m`, not `height (m)`.                      |
| `Parse error` on a namespace             | A space or hyphen in its name. Write `SiteContext`, not `Site context`.           |
| A flowchart breaks at a box called `end` | `end` is a keyword. Write `End` or `finish`.                                      |
| A label breaks the line                  | It holds `"`, `:` or `;`. Put the label in quotes, or write `#quot;` for a quote. |
| A Markdown table breaks at an arrow      | The arrow `<\|--` holds a `\|`. Inside a table cell, put a backslash before it.   |
| Lines cross everywhere                   | Too much in 1 diagram. Split it, or change `direction`.                           |

Render a file before you push: [Model a domain](../how-to/model-a-domain.md#check-that-every-diagram-renders).

## Read more

- [Class diagram](https://mermaid.js.org/syntax/classDiagram.html), [state diagram](https://mermaid.js.org/syntax/stateDiagram.html), [sequence diagram](https://mermaid.js.org/syntax/sequenceDiagram.html) and [flowchart](https://mermaid.js.org/syntax/flowchart.html): the full syntax.
- [Creating diagrams](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/creating-diagrams), GitHub: how GitHub renders Mermaid.
- [UML class diagrams](https://www.uml-diagrams.org/class-diagrams-overview.html): what each UML symbol means, for the curious.
