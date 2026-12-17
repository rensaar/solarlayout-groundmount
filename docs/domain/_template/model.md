# [Context name]: model

The aggregates of [context], what each holds, and the rules each keeps. Each diagram answers 1 question and has its own status line. The words come from [glossary.md](glossary.md); the reasons come from [interview.md](interview.md).

<!-- 1 section per aggregate, plus 1 per cross-context question. Keep each diagram under
     about 15 classes. Show the domain's concepts, not every field: no persistence
     columns, no DTOs, no framework types. Write every invariant in words below its
     diagram; a diagram cannot show a rule. -->

## [Aggregate name]

Status: Proposed

```mermaid
classDiagram
  direction TB
  namespace ContextName {
    class AggregateName {
      <<aggregate root>>
      AggregateId id
      Long version
      doSomething(input) Result
    }
    class ChildEntity {
      <<entity>>
      ChildId id
      SomeValue value
    }
    class SomeValue {
      <<value object>>
      amount in SI unit
    }
    class SomethingHappened {
      <<domain event>>
      AggregateId id
      Instant at
    }
    class AggregateRepository {
      <<repository>>
      find(id) AggregateName
      add(aggregate)
      replace(aggregate) AggregateName
    }
  }
  namespace OtherContext {
    class OtherAggregate {
      <<external>>
      OtherId id
    }
  }
  AggregateName "1" *-- "0..*" ChildEntity : contains
  ChildEntity --> "1" SomeValue : has
  AggregateName ..> SomethingHappened : publishes
  AggregateRepository ..> AggregateName : stores
  AggregateName ..> OtherAggregate : by id
```

| Rule (invariant)                          | Comes from                        |
| ----------------------------------------- | --------------------------------- |
| [What must always be true, in 1 sentence] | [Domain expert (Q1), or Proposed] |

- **Identity:** [the ID type and its TypeID prefix, such as `site_`]
- **Consistency boundary:** [what changes together in 1 transaction]
- **References:** [the other aggregates it holds by ID, and whether it pins a version]
- **Events:** [what it publishes, and who listens]
