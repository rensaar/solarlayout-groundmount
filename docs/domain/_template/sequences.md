# [Context name]: sequences

The key flows of [context]: who asks for what, which aggregate decides, and what other contexts learn. Each flow names its trigger, its outcome and the rules it checks.

<!-- Participants are a person or system outside, then the layers of the hexagon
     (adapter, use case, aggregate, repository port), then other contexts. Use ->> for a
     call and -) for an event that nobody waits for. Show the failure paths that a user
     would see, with alt blocks. -->

## [Flow name]

Status: Proposed

- **Trigger:** [who starts it, and how]
- **Outcome:** [what is true afterwards]

```mermaid
sequenceDiagram
  autonumber
  actor Engineer
  participant Web as adapter-web
  participant UC as Use case
  participant Agg as Aggregate
  participant Repo as Repository port
  participant Other as Other context
  Engineer->>Web: request
  Web->>UC: command
  UC->>Repo: find(id)
  Repo-->>UC: aggregate
  UC->>Agg: doSomething(input)
  alt a rule is broken
    Agg-->>UC: violations
    UC-->>Web: problem
    Web-->>Engineer: 422 with the problem
  else the rules hold
    Agg-->>UC: changed aggregate and event
    UC->>Repo: replace(aggregate)
    UC-)Other: SomethingHappened
    UC-->>Web: result
    Web-->>Engineer: 200
  end
```

| Step | Rule checked | Comes from         |
| ---- | ------------ | ------------------ |
| [5]  | [The rule]   | [model.md, rule 1] |
