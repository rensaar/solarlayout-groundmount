# [Context name]: lifecycle

How each aggregate of [context] moves from state to state, what moves it, and what is allowed in each state.

<!-- 1 diagram per aggregate that has states. Label every transition with the command or
     event that causes it, in the glossary's words. A state with no way out says so. -->

## [Aggregate name]

Status: Proposed

```mermaid
stateDiagram-v2
  direction LR
  [*] --> Draft : create
  Draft --> Active : confirm
  Active --> Active : revise
  Active --> Archived : archive
  Archived --> [*]
  note right of Archived
    Read only. Still readable
    by anything that pins it.
  end note
```

| State   | What is allowed       | What is refused, and the problem it returns |
| ------- | --------------------- | ------------------------------------------- |
| [State] | [Commands it accepts] | [Commands it refuses]                       |
